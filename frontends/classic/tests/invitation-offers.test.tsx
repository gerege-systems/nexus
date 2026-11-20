/**
 * An organisation's invitation to somebody who already has an account (src/portals/me/profile/invitation-offers.tsx):
 * an offer under «Харьяалагдах байгууллага», joined or declined by the person; nothing at all when there is none.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({ list: vi.fn(), answer: vi.fn() }));
vi.mock("@/portals/me/profile/api", () => ({ invitationOffersApi: stub }));

import { InvitationOffers } from "@/portals/me/profile/invitation-offers";

const offer = { id: "i-1", organisation: "Acme ХХК", role: "Clerk", expires_at: "2026-11-27T00:00:00Z" };

beforeEach(() => {
  vi.clearAllMocks();
});

test("no offer draws nothing", async () => {
  stub.list.mockResolvedValue({ invitations: [] });
  const { container } = render(<InvitationOffers />);
  await waitFor(() => expect(stub.list).toHaveBeenCalled());
  expect(container.textContent).toBe("");
});

test("joins an organisation that invited the person", async () => {
  stub.list.mockResolvedValueOnce({ invitations: [offer] }).mockResolvedValue({ invitations: [] });
  stub.answer.mockResolvedValue({ status: "accepted" });
  const person = userEvent.setup();
  render(<InvitationOffers />);

  expect(await screen.findByText("Acme ХХК")).toBeTruthy();
  expect(screen.getByText(/Clerk · join\.offer\.until/)).toBeTruthy();
  await person.click(screen.getByRole("button", { name: /join\.offer\.join/ }));

  await waitFor(() => expect(stub.answer).toHaveBeenCalledWith("i-1", true));
  expect(await screen.findByText("join.offer.joined {name=Acme ХХК}")).toBeTruthy();
});

test("declines an invitation", async () => {
  stub.list.mockResolvedValueOnce({ invitations: [offer] }).mockResolvedValue({ invitations: [] });
  stub.answer.mockResolvedValue({ status: "declined" });
  const person = userEvent.setup();
  render(<InvitationOffers />);

  await person.click(await screen.findByRole("button", { name: /join\.offer\.decline/ }));
  await waitFor(() => expect(stub.answer).toHaveBeenCalledWith("i-1", false));
  await waitFor(() => expect(screen.queryByText("Acme ХХК")).toBeNull());
});
