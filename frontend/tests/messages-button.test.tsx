/**
 * The header's «Мессеж» button: a popup of the newest conversations with the unread
 * count as its badge, polled and asked again when the messenger reads a
 * conversation; and the directory's «Мессеж бичих», which opens a conversation
 * with the organisation found, from the person's home only.
 */
import { act } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/account/messages" }));
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const api = vi.hoisted(() => ({ searchOrganisations: vi.fn() }));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));
const messages = vi.hoisted(() => ({ getUnreadMessages: vi.fn(), openOrgConversation: vi.fn(), listConversations: vi.fn() }));
vi.mock("@/shared/api/messages", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/messages")>()),
  ...messages,
}));
const workspace = vi.hoisted(() => ({ kind: "personal" }));
vi.mock("@/shell/access", () => ({ useAccess: () => ({ ready: true, me: { id: "me", workspace_kind: workspace.kind } }) }));

import { MESSAGES_READ } from "@/shared/api/messages";
import MessagesButton from "@/shell/messages-button";
import { AskToJoinDialog } from "@/features/profile/join-dialog";

beforeEach(() => {
  vi.clearAllMocks();
  workspace.kind = "personal";
  messages.getUnreadMessages.mockResolvedValue({ count: 3 });
  api.searchOrganisations.mockResolvedValue({ organisations: [{ slug: "khan", name: "Хаан банк" }] });
});

test("shows the unread count, on the messenger too", async () => {
  render(<MessagesButton />);
  expect((await screen.findByTestId("messages-badge")).textContent).toBe("3");
});

test("caps a large count at 99+", async () => {
  messages.getUnreadMessages.mockResolvedValue({ count: 250 });
  render(<MessagesButton />);
  expect((await screen.findByTestId("messages-badge")).textContent).toBe("99+");
});

test("no badge at zero", async () => {
  messages.getUnreadMessages.mockResolvedValue({ count: 0 });
  render(<MessagesButton />);
  await waitFor(() => expect(messages.getUnreadMessages).toHaveBeenCalled());
  expect(screen.queryByTestId("messages-badge")).toBeNull();
});

test("drops to the true count as soon as the messenger reads a conversation", async () => {
  render(<MessagesButton />);
  await screen.findByTestId("messages-badge");
  messages.getUnreadMessages.mockResolvedValue({ count: 0 });
  act(() => void window.dispatchEvent(new Event(MESSAGES_READ)));
  await waitFor(() => expect(screen.queryByTestId("messages-badge")).toBeNull());
});

test("opens the newest conversations; one opens on the messenger", async () => {
  messages.listConversations.mockResolvedValue([
    {
      id: "c1",
      kind: "org",
      title: "",
      tenant_name: "Хаан банк",
      unread: 2,
      last_message_at: "2026-11-10T10:00:00Z",
      last_message: { body: "Сайн байна уу", created_at: "2026-11-10T10:00:00Z" },
    },
  ]);
  const person = userEvent.setup();
  render(<MessagesButton />);
  await person.click(screen.getByRole("button", { name: "messages.view.title" }));
  await person.click(await screen.findByRole("button", { name: /Хаан банк/ }));
  expect(push).toHaveBeenCalledWith("/account/messages?c=c1");
});

test("a directory result offers to message the organisation, and the dialog closes", async () => {
  messages.openOrgConversation.mockResolvedValue({ id: "c9" });
  const onClose = vi.fn();
  render(<AskToJoinDialog onClose={onClose} onAsked={() => {}} />);
  await userEvent.click(await screen.findByRole("button", { name: "messages.field.compose" }));
  expect(messages.openOrgConversation).toHaveBeenCalledWith("khan");
  await waitFor(() => expect(push).toHaveBeenCalledWith("/account/messages?c=c9"));
  expect(onClose).toHaveBeenCalled();
});

test("in an organisation the directory does not offer to message", async () => {
  workspace.kind = "organisation";
  render(<AskToJoinDialog onClose={() => {}} onAsked={() => {}} />);
  expect(await screen.findByText("Хаан банк")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "messages.field.compose" })).toBeNull();
});
