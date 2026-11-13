"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мессеж» (/account/messages): the conversation list beside the open thread,
// picked by ?c=. In a home that is the citizen's threads with organisations; in
// an organisation, its staff conversations and the citizens' threads the person
// may see. On a phone the thread takes the list's place, with a back button.
// Requests are not a box of their own: «Хүсэлт» beside «Бүгд» and «Уншаагүй» lists
// what was asked of the workspace and what it asked (./requests), one picked by ?r=.
// The list is asked again every 30 seconds while the tab is visible; what the
// open thread does (read, send, block) is patched into it in place.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, MessageCircle, SquarePen, UserPlus, Users } from "lucide-react";

import { Alert, Button, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { Face, MessagesEmpty, MessagesShell, shortWhen } from "@/shared/messages-shell";
import { RequestDetail, RequestEntry } from "@/shared/request-table";
import { useAccess } from "@/shell/access";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { messagesApi, type Conversation } from "./api";
import { NewConversation } from "./new-conversation";
import { AddPartnerDialog, PartnerDetail, PartnerEntry, SuggestedEntry, usePartners } from "@/features/partners/partners";
import { useShareRequests } from "@/features/profile-detail/profile-detail";
import { useRequests } from "./requests";
import { Thread } from "./thread";

const PATH = "/account/messages";
const LIST_POLL_MS = 30_000;

/** What a conversation is called, to this reader. */
export function titleOf(c: Conversation, home: boolean, me: string | undefined): string {
  if (c.kind === "org") return home ? c.tenant_name : c.citizen_name || c.title;
  if (c.kind === "partner") return c.party_name || c.title;
  return (
    c.title ||
    (c.members ?? [])
      .filter((m) => m.id !== me)
      .map((m) => m.name)
      .join(", ")
  );
}

export function Messenger() {
  const { t } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  const openId = search.get("c") ?? "";
  // A notification names the workspace its conversation is read in (&w=, messages.go).
  const wanted = search.get("w") ?? "";
  const { me, can } = useAccess();
  const { switchTo, switching, failed: switchFailed } = useTenants(false);
  const home = isHome({ kind: me?.workspace_kind });
  const [failure, setFailure] = useState("");
  const [creating, setCreating] = useState(false);
  const conversations = useResource(() => messagesApi.conversations(), {
    initial: null as Conversation[] | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
  const list = conversations.data;
  const setList = conversations.setData;
  // Quietly: a poll that fails is asked again on the next tick, not shown.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      messagesApi.conversations().then(
        (rows) => {
          setFailure("");
          setList(rows);
        },
        () => undefined,
      );
    }, LIST_POLL_MS);
    return () => clearInterval(timer);
  }, [setList]);
  /** Applies what the open thread changed to its row; a new message moves it to the top. */
  const patch = (id: string, change: Partial<Conversation>) =>
    setList((rows) => {
      const row = rows?.find((r) => r.id === id);
      if (!rows || !row) return rows;
      const next = { ...row, ...change };
      return change.last_message ? [next, ...rows.filter((r) => r !== row)] : rows.map((r) => (r === row ? next : r));
    });

  const select = (id: string) => router.replace(id ? `${PATH}?c=${encodeURIComponent(id)}` : PATH);
  // «Харилцагчид» and «Хүсэлт» (?f=): the list is the partners or the requests, ?r= the one open.
  const mode = search.get("f") === "requests" ? "requests" : search.get("f") === "partners" ? "partners" : "";
  const asking = mode === "requests";
  const picked = search.get("r") ?? "";
  const pick = (f: string, key = "") => router.replace(`${PATH}?f=${f}${key ? `&r=${encodeURIComponent(key)}` : ""}`);
  const pickRequest = (key: string) => pick("requests", key);
  const pickedRequest = asking ? picked : "";
  const partners = usePartners();
  const asked = useRequests();
  const shares = useShareRequests();
  const requests = { ...asked, rows: [...partners.requests, ...shares, ...asked.rows].sort((a, b) => b.at.localeCompare(a.at)) };
  const [adding, setAdding] = useState(false);
  const current = list?.find((c) => c.id === openId);
  // Never switched for them: the page they are on belongs to the workspace they are in.
  const elsewhere = !!wanted && wanted !== me?.tenant_id && (mode ? !picked : !!openId && !!list && !current);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const shown = list?.filter((c) => (!unreadOnly || c.unread > 0) && (!needle || titleOf(c, home, me?.id).toLowerCase().includes(needle)));
  const shownRequests = requests.rows.filter(
    (row) => !needle || `${row.title} ${row.detail ?? ""} ${row.party} ${row.app}`.toLowerCase().includes(needle),
  );
  const openRequest = requests.rows.find((row) => row.key === pickedRequest);
  const shownPartners = partners.active.filter((p) => !needle || `${p.name} ${p.label}`.toLowerCase().includes(needle));
  const openPartner = mode === "partners" ? partners.active.find((p) => p.id === picked) : undefined;
  // What waits on this workspace's answer, on the chip.
  const waiting = requests.rows.filter((row) => !row.sent && row.bucket === "pending").length;
  const unreadCount = list?.filter((c) => c.unread > 0).length ?? 0;
  const counted = (label: string, n: number) => (n ? `${label} ${n}` : label);
  const chip = (on: boolean) =>
    cn(
      "h-9 flex-none rounded-full px-3.5 text-[14px] font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? "bg-accent-soft text-accent-subtle-foreground" : "bg-background-muted text-foreground hover:bg-line",
    );
  const face =
    "flex w-[84px] flex-none flex-col items-center gap-1.5 rounded-xl p-1.5 text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <>
      <MessagesShell
        label={t("messages.view.title")}
        search={query}
        onSearch={setQuery}
        placeholder={t(mode ? "base.action.search" : "messages.field.search")}
        showDetail={asking ? !!openRequest : mode === "partners" ? !!openPartner : !!openId}
        action={
          mode === "partners" ? (
            partners.manage ? (
              <button
                type="button"
                onClick={() => setAdding(true)}
                aria-label={t("partners.action.add")}
                title={t("partners.action.add")}
                className="grid size-9 flex-none place-items-center rounded-full bg-background-muted text-foreground hover:bg-line"
              >
                <UserPlus className="size-[18px]" aria-hidden />
              </button>
            ) : null
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              aria-label={t("messages.action.new")}
              title={t("messages.action.new")}
              className="grid size-9 flex-none place-items-center rounded-full bg-background-muted text-foreground hover:bg-line"
            >
              <SquarePen className="size-[18px]" aria-hidden />
            </button>
          )
        }
        // Adding a partner floats at the list's foot, a round button as a phone's «+».
        fab={
          partners.manage ? (
            <button
              type="button"
              onClick={() => setAdding(true)}
              aria-label={t("partners.action.add")}
              title={t("partners.action.add")}
              className="grid size-14 place-items-center rounded-full bg-accent text-on-accent shadow-lg outline-none hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <UserPlus className="size-6" aria-hidden />
            </button>
          ) : null
        }
        top={
          <>
            {/* The partners' faces at the top, as Messenger's people: one tap opens them. */}
            {!mode && partners.active.length > 0 ? (
              <div className="flex gap-1 overflow-x-auto px-2 pt-1 pb-2">
                {partners.active.map((p) => (
                  <button key={p.id} type="button" onClick={() => pick("partners", p.id)} className={face}>
                    <Face name={p.name} size={64} />
                    <span className="w-full truncate text-center text-[13px]">{p.name.split(/\s+/)[0]}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <div className="flex gap-2 overflow-x-auto px-4 pb-2">
              {(
                [
                  ["all", !mode && !unreadOnly, t("messages.filter.all")],
                  ["unread", !mode && unreadOnly, counted(t("messages.state.unread"), unreadCount)],
                  ["partners", mode === "partners", t("partners.view.title")],
                  ["requests", asking, counted(t("web.inbox.requests"), waiting)],
                ] as const
              ).map(([key, on, label]) => (
                <button
                  key={key}
                  type="button"
                  className={chip(on)}
                  aria-pressed={on}
                  onClick={() => {
                    setUnreadOnly(key === "unread");
                    if (key === "requests" || key === "partners") pick(key);
                    else if (mode) select("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        }
        list={
          <>
            {partners.notice ? (
              <Alert variant="success" className="m-2">
                {partners.notice}
              </Alert>
            ) : null}
            {mode === "partners" ? (
              <>
                {partners.failure ? (
                  <Alert variant="danger" className="m-2">
                    {partners.failure}
                  </Alert>
                ) : null}
                {partners.suggested ? <SuggestedEntry dev={partners.suggested} state={partners} /> : null}
                {partners.list === null && !partners.failure ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-2 h-12" />) : null}
                {partners.list && shownPartners.length === 0 ? (
                  <p className="m-0 px-4 py-10 text-center text-sm text-subtle">
                    {t(partners.active.length ? "partners.empty.search" : "partners.empty.active_hint")}
                  </p>
                ) : null}
                {shownPartners.map((p) => (
                  <PartnerEntry key={p.id} partner={p} state={partners} on={p.id === picked} onPick={() => pick("partners", p.id)} />
                ))}
              </>
            ) : asking ? (
              <>
                {requests.failure ? (
                  <Alert variant="danger" className="m-2">
                    {requests.failure}
                  </Alert>
                ) : null}
                {requests.loading ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-2 h-12" />) : null}
                {!requests.loading && shownRequests.length === 0 ? (
                  <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{t("web.inbox.none")}</p>
                ) : null}
                {shownRequests.map((row) => (
                  <RequestEntry
                    key={row.key}
                    row={row}
                    sent={row.sent}
                    on={row.key === pickedRequest}
                    onPick={() => pickRequest(row.key)}
                  />
                ))}
              </>
            ) : (
              <>
                {failure ? (
                  <Alert variant="danger" className="m-2">
                    {failure}
                  </Alert>
                ) : null}
                {list === null && !failure ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-2 h-12" />) : null}
                {shown?.length === 0 ? <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{t("messages.view.empty")}</p> : null}
                {shown?.map((c) => {
                  const name = titleOf(c, home, me?.id);
                  const unread = c.id !== openId ? c.unread : 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => select(c.id)}
                      aria-current={c.id === openId || undefined}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-start text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring",
                        c.id === openId && "bg-accent-soft hover:bg-accent-soft",
                      )}
                    >
                      <Face name={name} size={60} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex min-w-0 items-baseline gap-2">
                          <b className={cn("min-w-0 flex-1 truncate text-[16px]", unread ? "font-bold" : "font-medium")}>{name}</b>
                          <span className={cn("flex-none text-[13px]", unread ? "font-semibold text-accent" : "text-subtle")}>
                            {shortWhen(c.last_message?.created_at ?? c.last_message_at)}
                          </span>
                        </span>
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn("min-w-0 flex-1 truncate text-[14px]", unread ? "font-semibold text-foreground" : "text-subtle")}
                          >
                            {c.last_message
                              ? `${c.last_message.sender_id && c.last_message.sender_id === me?.id ? `${t("messages.view.you")}: ` : c.last_message.sender_name ? `${c.last_message.sender_name}: ` : ""}${c.last_message.body}`
                              : ""}
                          </span>
                          {unread ? (
                            <span
                              aria-label={`${t("messages.state.unread")}: ${unread}`}
                              className="size-3 flex-none rounded-full bg-accent"
                            />
                          ) : null}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </>
        }
        detail={
          elsewhere ? (
            <MessagesEmpty
              icon={<MessageCircle />}
              title={t("messages.view.elsewhere")}
              text={switchFailed || undefined}
              action={
                <Button size="sm" loading={switching} onClick={() => void switchTo(wanted, true)}>
                  {t("messages.action.switch")}
                </Button>
              }
            />
          ) : mode === "partners" ? (
            openPartner ? (
              <PartnerDetail key={openPartner.id} partner={openPartner} state={partners} onBack={() => pick("partners")} />
            ) : (
              <MessagesEmpty icon={<Users />} title={t(partners.active.length ? "partners.field.search" : "partners.empty.active")} />
            )
          ) : asking ? (
            openRequest ? (
              <RequestDetail row={openRequest} sent={openRequest.sent} onBack={() => pickRequest("")} />
            ) : (
              <MessagesEmpty icon={<CircleCheck />} title={t(requests.rows.length ? "web.requests.pick" : "web.inbox.none")} />
            )
          ) : current && me ? (
            <Thread
              key={current.id}
              conversation={current}
              title={titleOf(current, home, me?.id)}
              me={me.id}
              home={home}
              mayBlock={!home && current.kind === "org" && can("messages.reply")}
              onBack={() => select("")}
              onChange={(change) => patch(current.id, change)}
              onLeft={() => {
                select("");
                setList((rows) => rows?.filter((r) => r.id !== current.id) ?? rows);
              }}
            />
          ) : (
            <MessagesEmpty
              icon={<MessageCircle />}
              title={t(openId && list ? "messages.view.not_found" : "messages.view.pick")}
              // On a phone this column is the whole screen: the way back is needed when nothing opened too.
              action={
                openId ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="md:hidden"
                    aria-label={t("messages.action.back")}
                    onClick={() => select("")}
                  >
                    ← {t("messages.action.back")}
                  </Button>
                ) : undefined
              }
            />
          )
        }
      />
      <AddPartnerDialog open={adding} state={partners} onClose={() => setAdding(false)} />
      <NewConversation
        open={creating}
        home={home}
        onClose={() => setCreating(false)}
        onOpened={(c) => {
          setCreating(false);
          setList((rows) => [c, ...(rows ?? []).filter((r) => r.id !== c.id)]);
          select(c.id);
        }}
      />
    </>
  );
}
