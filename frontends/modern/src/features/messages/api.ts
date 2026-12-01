/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The messenger's API (/api/v1/messages, backend/internal/workspace/messages).
// The shell's unread badge and the directory's «Мессеж бичих» are in shared/api/messages.

import { request } from "@/shared/api/request";

export interface Member {
  id: string;
  name: string;
}

/** A file a message names; its bytes stay on the sender's device (files.ts, docs/MESSAGES_P2P.md). */
export interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
  /** sha256 over the sha256 of every 64 KiB chunk, hex. */
  root: string;
  /** A small WebP preview, data: URL; images only. */
  thumb?: string;
  /** AES-256-GCM key (base64) for the relay's copy (files.ts). */
  key?: string;
}

export interface Message {
  id: string;
  /** Absent for the citizen on the organisation's reply: staff_name says who typed it. */
  sender_id?: string;
  /** Who it is from, to the reader: to a citizen an organisation's reply is the organisation's. */
  sender_name: string;
  /** Who typed a reply made as the organisation; only on those. */
  staff_name?: string;
  as_tenant: boolean;
  /** The sender's name for P2P (POST …/signal): set even where sender_id is not (docs/MESSAGES_P2P.md). */
  sender_peer?: string;
  body: string;
  attachments?: Attachment[];
  created_at: string;
}

export interface Conversation {
  id: string;
  kind: "org" | "staff" | "partner";
  title: string;
  tenant_id: string;
  tenant_name: string;
  citizen_id?: string;
  citizen_name?: string;
  members?: Member[];
  last_message?: Message;
  unread: number;
  blocked: boolean;
  last_message_at: string;
  /** A partner conversation's other side, as this workspace sees it. */
  party_name?: string;
  party_kind?: "organisation" | "personal";
  /** That side's workspace (GET /partners' party_id): an app's cards in the conversation are with it. */
  party_id?: string;
  /** The partnership has ended: read, not written. */
  closed?: boolean;
}

/** An active partner to start a conversation with (GET /partners, features/partners). */
export interface ActivePartner {
  id: string;
  name: string;
  kind: "organisation" | "personal";
  status: string;
}

export type OpenBody =
  | { kind: "org"; slug: string }
  | { kind: "staff"; member_ids: string[]; title?: string }
  /** With a partner: two organisations or two people share one conversation, an organisation and a person their thread. */
  | { kind: "partner"; partnership_id: string };

const base = "/messages/conversations";
const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) });

export const messagesApi = {
  conversations: async () => (await request<{ conversations: Conversation[] | null }>(base)).conversations ?? [],
  open: (body: OpenBody) => request<Conversation>(base, post(body)),
  messages: (id: string, page: { after?: string; before?: string } = {}) => {
    const q = new URLSearchParams(Object.entries(page).filter((e): e is [string, string] => !!e[1])).toString();
    // seen_at: when the other side last read the conversation (its «Уншсан»).
    return request<{ messages: Message[] | null; next?: string; seen_at?: string }>(`${base}/${id}/messages${q ? `?${q}` : ""}`);
  },
  send: (id: string, body: string, attachments?: Attachment[]) => request<Message>(`${base}/${id}/messages`, post({ body, attachments })),
  read: (id: string) => request<void>(`${base}/${id}/read`, { method: "POST" }),
  /** The temporary relay (docs/MESSAGES_P2P.md, phase 3): where the sender puts its file, where a party reads it. */
  relayPut: (id: string, file: string) =>
    request<{ url: string; expires_at: string }>(`${base}/${id}/attachments/${file}/relay`, { method: "POST" }),
  relayGet: (id: string, file: string) => request<{ url: string }>(`${base}/${id}/attachments/${file}/relay`),
  held: (id: string, file: string) => request<void>(`${base}/${id}/attachments/${file}/held`, { method: "POST" }),
  /** Who else of the conversation holds a file, most recent first (phase 4: they give it on). */
  holders: async (id: string, file: string) =>
    (await request<{ peers: string[] | null }>(`${base}/${id}/attachments/${file}/holders`)).peers ?? [],
  /** «бичиж байна…» to the other parties, kept nowhere (typing.ts). */
  typing: (id: string) => request<void>(`${base}/${id}/typing`, { method: "POST" }),
  /** One WebRTC offer, answer or candidate to another party, passed on and kept nowhere (peer.ts). */
  signal: (id: string, to: string, data: object) => request<void>(`${base}/${id}/signal`, post({ to, data })),
  addMembers: (id: string, ids: string[]) => request<void>(`${base}/${id}/members`, post({ user_ids: ids })),
  colleagues: async () => (await request<{ colleagues: Member[] | null }>("/messages/colleagues")).colleagues ?? [],
  partners: async () =>
    ((await request<{ partners: ActivePartner[] | null }>("/partners")).partners ?? []).filter((p) => p.status === "active"),
  leave: (id: string) => request<void>(`${base}/${id}/members/me`, { method: "DELETE" }),
  /** «Чат устгах»: for this reader only; the other side keeps it, a request still waiting stays (migration 00223). */
  clear: (id: string) => request<void>(`${base}/${id}`, { method: "DELETE" }),
  block: (id: string, on: boolean) => request<void>(`${base}/${id}/block`, { method: on ? "POST" : "DELETE" }),
};

/**
 * The server's cursor for one message: base64url without padding of
 * "created_at|id" (messages.go cursor). Polling needs the newest message's,
 * and a newest-first page only hands back the one for going further back.
 */
export function cursorOf(m: Message): string {
  return btoa(`${m.created_at}|${m.id}`).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * The partner a conversation is with (their workspace, as GET /partners' party_id): a partner conversation's
 * other side; at home, an organisation's own conversation with the person (how a person talks to an
 * organisation partner); on the organisation's side, that person's own workspace when they are partners
 * (the server's party_id, migration 00225). Undefined for the rest.
 */
export const partyOf = (c: Pick<Conversation, "kind" | "party_id" | "tenant_id">, home: boolean) =>
  c.kind === "partner" ? c.party_id : c.kind === "org" ? (home ? c.tenant_id : c.party_id) : undefined;
