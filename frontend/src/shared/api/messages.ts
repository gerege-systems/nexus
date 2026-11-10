/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// What the shell and the directory ask of the messenger; the screen itself is
// features/messages.

import { request } from "@/shared/api/request";

/** Fired on window when the messenger marks a conversation read, so the header badge asks again. */
export const MESSAGES_READ = "gerege:messages-read";

/** Unread conversations in this workspace, for the header badge. */
export const getUnreadMessages = () => request<{ count: number }>("/messages/unread");

/** Opens (or finds) the person's conversation with an organisation, from the directory. */
export const openOrgConversation = (slug: string) =>
  request<{ id: string }>("/messages/conversations", { method: "POST", body: JSON.stringify({ kind: "org", slug }) });

/** A conversation as the header's popup lists it (backend messages.Conversation, the fields it reads). */
export interface ConversationSummary {
  id: string;
  kind: "org" | "staff";
  title: string;
  tenant_name: string;
  citizen_name?: string;
  members?: { id: string; name: string }[];
  last_message?: { body: string; created_at: string };
  unread: number;
  last_message_at: string;
}

/** The workspace's conversations, newest first, for the header's popup. */
export const listConversations = async () =>
  (await request<{ conversations: ConversationSummary[] | null }>("/messages/conversations")).conversations ?? [];
