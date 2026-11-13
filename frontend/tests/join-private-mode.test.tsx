/**
 * /join/<slug> for somebody who is not signed in. On a private platform a first e-ID sign-in opens no account, so the
 * page says the organisation takes new people by invitation and offers sign-in only to people who have an account;
 * on a public one it offers «continue with e-ID» as before.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({ useParams: () => ({ slug: "acme" }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const stub = vi.hoisted(() => ({ getJoinDoor: vi.fn(), getMe: vi.fn(), ssoConfig: vi.fn() }));
vi.mock("@/shell/api", () => ({ api: stub }));

import JoinPage from "@/app/(public)/join/[slug]/page";

beforeEach(() => {
  vi.clearAllMocks();
  stub.getJoinDoor.mockResolvedValue({ slug: "acme", name: "Acme", join_policy: "on_request", fields: [], accepting: true });
  stub.getMe.mockRejectedValue(Object.assign(new Error("unauthorized"), { status: 401 }));
});

test("a private platform: by invitation only, and sign-in for people who already have an account", async () => {
  stub.ssoConfig.mockResolvedValue({ enabled: false, local_login: true, google: { enabled: false }, access_mode: "private" });
  render(<JoinPage />);

  expect(await screen.findByText("join.message.invite_only")).toBeTruthy();
  const link = screen.getByRole("link", { name: /join\.action\.signin_existing/ });
  expect(link.getAttribute("href")).toBe("/login?next=%2Fjoin%2Facme");
  expect(screen.queryByText("join.action.signin")).toBeNull();
  expect(screen.queryByText("join.view.signin_hint")).toBeNull();
});

test("a public platform: continue with e-ID, as before", async () => {
  stub.ssoConfig.mockResolvedValue({ enabled: false, local_login: true, google: { enabled: false }, access_mode: "public" });
  render(<JoinPage />);

  expect(await screen.findByText("join.view.signin_hint")).toBeTruthy();
  expect(screen.getByRole("link", { name: /join\.action\.signin$/ }).getAttribute("href")).toBe("/login?next=%2Fjoin%2Facme");
  expect(screen.queryByText("join.message.invite_only")).toBeNull();
});
