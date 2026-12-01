/**
 * «Мессеж» (/account/messages, src/features/messages): the conversation list
 * beside the open thread (?c=), a composer that sends on Enter, a retry for a
 * message that did not go, what came after the last one read on the live stream, and a
 * notification's conversation from another workspace offering the switch.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const replace = vi.hoisted(() => vi.fn());
const params = vi.hoisted(() => ({ value: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  useSearchParams: () => params.value,
  usePathname: () => "/account/messages",
}));
vi.mock("@/shared/api/messages", async (original) => ({
  ...(await original<typeof import("@/shared/api/messages")>()),
  getUnreadMessages: async () => ({ count: 0 }),
}));
const identity = vi.hoisted(() => ({ kind: "personal", permissions: [] as string[] }));
vi.mock("@/shell/access", () => ({
  useAccess: () => ({
    ready: true,
    me: { id: "me", is_admin: false, tenant_id: "home1", workspace_kind: identity.kind, permissions: identity.permissions },
    isAdmin: false,
    can: (code: string) => identity.permissions.includes(code),
  }),
}));
vi.mock("@/shell/api", () => ({ api: { searchOrganisations: vi.fn(), getAccessOverview: vi.fn() } }));
const switchTo = vi.hoisted(() => vi.fn());
vi.mock("@/shell/tenant-choices", () => ({ useTenants: () => ({ switchTo, switching: false }) }));
const messagesApi = vi.hoisted(() => ({
  conversations: vi.fn(),
  open: vi.fn(),
  messages: vi.fn(),
  send: vi.fn(),
  read: vi.fn(async () => undefined),
  typing: vi.fn(async () => undefined),
  addMembers: vi.fn(),
  leave: vi.fn(),
  block: vi.fn(),
}));
vi.mock("@/features/messages/api", async (original) => ({
  ...(await original<typeof import("@/features/messages/api")>()),
  messagesApi,
}));

import { ApiError } from "@/shared/api/request";
import { FakeEventSource, liveSay } from "./helpers/live";
import { Messenger } from "@/features/messages/messenger";
import { MessengerFilters } from "@/shared/messages-shell";
import type { Conversation, Message } from "@/features/messages/api";

const org: Conversation = {
  id: "c1",
  kind: "org",
  title: "",
  tenant_id: "t1",
  tenant_name: "Хаан банк",
  citizen_id: "me",
  citizen_name: "Би",
  unread: 1,
  blocked: false,
  last_message_at: "2026-11-10T10:00:00Z",
};

function msg(over: Partial<Message>): Message {
  return { id: "m1", sender_id: "me", sender_name: "Би", as_tenant: false, body: "Сайн уу", created_at: "2026-11-10T10:00:00Z", ...over };
}

function openThread(conversation: Conversation = org, messages: Message[] = []) {
  params.value = new URLSearchParams(`c=${conversation.id}`);
  messagesApi.conversations.mockResolvedValue([conversation]);
  messagesApi.messages.mockResolvedValue({ messages });
  render(<Messenger />);
}

beforeEach(() => {
  vi.stubGlobal("EventSource", FakeEventSource);
  identity.kind = "personal";
  identity.permissions = [];
  params.value = new URLSearchParams();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a conversation opens from ?c= and marks it read", async () => {
  openThread();
  await waitFor(() => expect(messagesApi.read).toHaveBeenCalledWith("c1"));
  expect(messagesApi.messages).toHaveBeenCalledWith("c1", {});
  expect(screen.getAllByText("Хаан банк").length).toBeGreaterThan(0);
});

test("Enter sends, Shift+Enter does not", async () => {
  messagesApi.send.mockImplementation(async (_id: string, body: string) => msg({ id: "m9", body }));
  openThread();
  const box = await screen.findByLabelText("messages.field.compose");
  await userEvent.type(box, "Мөр нэг{Shift>}{Enter}{/Shift}");
  expect(messagesApi.send).not.toHaveBeenCalled();
  await userEvent.type(box, "мөр хоёр{Enter}");
  await waitFor(() => expect(messagesApi.send).toHaveBeenCalledWith("c1", "Мөр нэг\nмөр хоёр", undefined));
  expect((box as HTMLTextAreaElement).value).toBe("");
});

test("a failed send shows retry, and retry sends again", async () => {
  messagesApi.send.mockRejectedValueOnce(new ApiError("boom", 500)).mockResolvedValueOnce(msg({ id: "m9", body: "Тест" }));
  openThread();
  const box = await screen.findByLabelText("messages.field.compose");
  await userEvent.type(box, "Тест{Enter}");
  const retry = await screen.findByRole("button", { name: "messages.action.retry" });
  await userEvent.click(retry);
  await waitFor(() => expect(messagesApi.send).toHaveBeenCalledTimes(2));
  expect(messagesApi.send).toHaveBeenLastCalledWith("c1", "Тест", undefined);
  await waitFor(() => expect(screen.queryByRole("button", { name: "messages.action.retry" })).toBeNull());
});

test("a blocked thread has no composer", async () => {
  openThread({ ...org, blocked: true });
  expect(await screen.findByText("messages.message.blocked")).toBeTruthy();
  expect(screen.queryByLabelText("messages.field.compose")).toBeNull();
});

test("the organisation's reply shows the organisation and, small, the staff name to the citizen", async () => {
  openThread(org, [
    msg({ id: "m2", sender_id: "staff-1", sender_name: "Хаан банк", staff_name: "Батаа", as_tenant: true, body: "Тусалъя" }),
  ]);
  expect(await screen.findByText("Тусалъя")).toBeTruthy();
  // The list row and the thread's header (the info panel opens from the «i»); in the reply's bubble, as a
  // messenger has it, only who typed it.
  expect(screen.getAllByText("Хаан банк").length).toBe(2);
  expect(screen.getByText("Батаа")).toBeTruthy();
});

test("a live «messages» asks only for what is after the last message", async () => {
  const last = msg({ id: "0b0e7b3e-1111-4222-8333-444455556666", created_at: "2026-11-10T10:00:00.123456Z" });
  openThread(org, [last]);
  await screen.findByText("Сайн уу");
  act(() => liveSay("messages"));
  const cursor = Buffer.from(`${last.created_at}|${last.id}`).toString("base64url");
  await waitFor(() => expect(messagesApi.messages).toHaveBeenNthCalledWith(2, "c1", { after: cursor }));
});

test("a send does not move the cursor past what others wrote meanwhile", async () => {
  const last = msg({ id: "m1", created_at: "2026-11-10T10:00:00.1Z" });
  const theirs = msg({
    id: "m5",
    sender_id: "staff-1",
    sender_name: "Хаан банк",
    as_tenant: true,
    body: "Хариу",
    created_at: "2026-11-10T10:00:00.15Z",
  });
  const mine = msg({ id: "m9", body: "Дахиад", created_at: "2026-11-10T10:00:00.2Z" });
  messagesApi.send.mockResolvedValue(mine);
  openThread(org, [last]);
  await userEvent.type(await screen.findByLabelText("messages.field.compose"), "Дахиад{Enter}");
  await waitFor(() => expect(messagesApi.send).toHaveBeenCalled());
  messagesApi.messages.mockResolvedValue({ messages: [theirs, mine] });
  act(() => liveSay("messages"));
  const cursor = Buffer.from(`${last.created_at}|${last.id}`).toString("base64url");
  await waitFor(() => expect(messagesApi.messages).toHaveBeenCalledTimes(2));
  expect(messagesApi.messages).toHaveBeenNthCalledWith(2, "c1", { after: cursor });
  await screen.findByText("Хариу");
  // In the server's order: theirs (…00.15) before mine (…00.2), though mine arrived first.
  // In the thread (the frame's second column): the list row shows the last one too.
  const thread = within(document.querySelectorAll("section")[1]!);
  const bodies = thread.getAllByText(/^(Сайн уу|Хариу|Дахиад)$/).map((e) => e.textContent);
  expect(bodies).toEqual(["Сайн уу", "Хариу", "Дахиад"]);
});

test("on a phone, a ?c= that is not in the list still has a way back", async () => {
  params.value = new URLSearchParams("c=gone");
  messagesApi.conversations.mockResolvedValue([org]);
  render(<Messenger />);
  expect(await screen.findByText("messages.view.not_found")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "messages.action.back" }));
  expect(replace).toHaveBeenCalledWith("/account/messages");
});

test("staff with the reply right can block a citizen's thread", async () => {
  identity.kind = "organisation";
  identity.permissions = ["messages.reply"];
  messagesApi.block.mockResolvedValue(undefined);
  openThread({ ...org, citizen_id: "cz", citizen_name: "Дорж" });
  // Blocking lives in the conversation's info panel, opened from the «i» beside the thread on a computer.
  fireEvent.click(await screen.findByRole("button", { name: "messages.action.info" }));
  fireEvent.click(await screen.findByRole("button", { name: "messages.action.block" }));
  await waitFor(() => expect(messagesApi.block).toHaveBeenCalledWith("c1", true));
});

test("a link to another workspace switches there by itself, so a notification lands where it points", async () => {
  switchTo.mockClear();
  params.value = new URLSearchParams("c=c7&w=org9");
  messagesApi.conversations.mockResolvedValue([org]);
  render(<Messenger />);
  await waitFor(() => expect(switchTo).toHaveBeenCalledWith("org9", true));
  // Once: failing, the switch is offered instead.
  expect(switchTo).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "messages.action.switch" })).toBeTruthy();
});

test("a request named for another workspace switches there too", async () => {
  switchTo.mockClear();
  params.value = new URLSearchParams("f=requests&r=share:s1&w=org9");
  messagesApi.conversations.mockResolvedValue([org]);
  render(<Messenger />);
  await waitFor(() => expect(switchTo).toHaveBeenCalledWith("org9", true));
});

test("a ?w= naming this workspace is just not found", async () => {
  params.value = new URLSearchParams("c=c7&w=home1");
  messagesApi.conversations.mockResolvedValue([org]);
  render(<Messenger />);
  expect(await screen.findByText("messages.view.not_found")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "messages.action.switch" })).toBeNull();
});

test("the list is asked again when the live stream says «messages», never on a timer", async () => {
  messagesApi.conversations.mockClear();
  messagesApi.conversations.mockResolvedValue([org, { ...org, id: "c2", unread: 2, tenant_name: "Голомт" }]);
  messagesApi.messages.mockResolvedValue({ messages: [] });
  params.value = new URLSearchParams("c=c1");
  render(<Messenger />);
  await waitFor(() => expect(messagesApi.read).toHaveBeenCalledWith("c1"));
  expect(messagesApi.conversations).toHaveBeenCalledTimes(1);
  act(() => liveSay("messages"));
  await waitFor(() => expect(messagesApi.conversations).toHaveBeenCalledTimes(2));
});

const partner: Conversation = {
  ...org,
  id: "c9",
  kind: "partner",
  citizen_id: undefined,
  citizen_name: undefined,
  party_name: "Demo Trade LLC",
  party_kind: "organisation",
};

test("a partner conversation is named for the other side, its typist small, from an organisation too", async () => {
  identity.kind = "organisation";
  openThread(partner, [
    msg({ id: "m3", sender_id: "", sender_name: "Demo Trade LLC", staff_name: "Болд", as_tenant: true, body: "Уулзъя" }),
  ]);
  expect(await screen.findByText("Уулзъя")).toBeTruthy();
  expect(screen.getByText("Болд")).toBeTruthy();
  // In the thread's header (the info panel beside it opens from the «i»).
  expect(screen.getAllByText("messages.view.partner · partners.kind.organisation").length).toBe(1);
});

test("an ended partnership's conversation is read, not written", async () => {
  openThread({ ...partner, closed: true });
  expect(await screen.findByText("messages.message.partner_ended")).toBeTruthy();
  expect(screen.queryByLabelText("messages.field.compose")).toBeNull();
});

test("a computer opens on the first conversation; with none, it says there are none", async () => {
  messagesApi.conversations.mockResolvedValue([org]);
  const first = render(<Messenger />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/account/messages?c=c1"));
  first.unmount();
  replace.mockClear();
  messagesApi.conversations.mockResolvedValue([]);
  render(<Messenger />);
  expect(await screen.findAllByText("messages.view.empty")).not.toHaveLength(0);
  expect(replace).not.toHaveBeenCalled();
});

test("a distribution's filters: the core's it hides are gone, its own chip lists and opens its own", async () => {
  params.value = new URLSearchParams("f=deals&r=d2");
  messagesApi.conversations.mockResolvedValue([org]);
  render(
    <MessengerFilters.Provider
      value={{
        hide: ["unread"],
        filters: [
          {
            key: "deals",
            label: "Гэрээ",
            useCount: () => 2,
            List: ({ picked }) => <p>жагсаалт {picked}</p>,
            Detail: ({ picked }) => <p>нээлттэй {picked}</p>,
          },
        ],
      }}
    >
      <Messenger />
    </MessengerFilters.Provider>,
  );
  expect((await screen.findByRole("button", { name: "Гэрээ 2" })).getAttribute("aria-pressed")).toBe("true");
  // One list: no «Харилцагчид» or «Хүсэлт» of the core's own.
  expect(screen.queryByRole("button", { name: "partners.view.title" })).toBeNull();
  expect(screen.queryByRole("button", { name: /^messages\.state\.unread/ })).toBeNull();
  screen.getByText("жагсаалт d2");
  screen.getByText("нээлттэй d2");
  // Nothing of its own was opened for it: the core's first conversation is not picked over the distribution's filter.
  expect(replace).not.toHaveBeenCalledWith(expect.stringContaining("c=c1"));
});

test("my last message reads «Уншсан» once the other side has read it, and not before", async () => {
  params.value = new URLSearchParams("c=c1");
  messagesApi.conversations.mockResolvedValue([org]);
  messagesApi.messages.mockResolvedValue({ messages: [msg({})], seen_at: "2026-11-10T10:00:01Z" });
  render(<Messenger />);
  expect(await screen.findByLabelText("messages.view.seen")).toBeTruthy();
});

test("a message the other side has not read yet is not marked seen", async () => {
  params.value = new URLSearchParams("c=c1");
  messagesApi.conversations.mockResolvedValue([org]);
  messagesApi.messages.mockResolvedValue({ messages: [msg({})], seen_at: "2026-11-10T09:59:00Z" });
  render(<Messenger />);
  expect(await screen.findAllByText("Сайн уу")).toBeTruthy();
  expect(screen.queryByLabelText("messages.view.seen")).toBeNull();
});

test("«бичиж байна…» shows while the other side types, with the name its messages give it", async () => {
  params.value = new URLSearchParams("c=c1");
  messagesApi.conversations.mockResolvedValue([org]);
  messagesApi.messages.mockResolvedValue({
    messages: [msg({ id: "m2", sender_id: "staff-1", sender_name: "Хаан банк", sender_peer: "p-bank", as_tenant: true, body: "Тусалъя" })],
  });
  render(<Messenger />);
  await screen.findAllByText("Тусалъя");
  FakeEventSource.last?.dispatchEvent(new MessageEvent("typing", { data: JSON.stringify({ c: "c1", from: "p-bank", d: {} }) }));
  expect(await screen.findByText(/messages.view.typing/)).toBeTruthy();
  expect(screen.getByText(/Хаан банк ·/)).toBeTruthy();
});

test("typing tells the other side, at most once in a few seconds", async () => {
  openThread(org, [msg({})]);
  const box = await screen.findByRole("textbox", { name: "messages.field.compose" });
  fireEvent.change(box, { target: { value: "С" } });
  fireEvent.change(box, { target: { value: "Са" } });
  await waitFor(() => expect(messagesApi.typing).toHaveBeenCalledTimes(1));
  expect(messagesApi.typing).toHaveBeenCalledWith("c1");
});
