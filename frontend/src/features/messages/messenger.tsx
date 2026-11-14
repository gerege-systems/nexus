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

import { useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, Mail, MessageCircle, MessagesSquare, UserPlus, Users } from "lucide-react";

import { Alert, Button, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useLive } from "@/shared/live";
import { useI18n } from "@/shared/i18n";
import {
  ConversationMarks,
  Face,
  MessagesEmpty,
  MessagesShell,
  MessengerFilters,
  shortWhen,
  type MessengerFilter,
} from "@/shared/messages-shell";
import { partnersApi } from "@/features/partners/api";
import { usePhone } from "@/shared/hooks/use-phone";
import { RequestDetail, RequestEntry } from "@/shared/request-table";
import { useAccess } from "@/shell/access";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { messagesApi, partyOf, type Conversation } from "./api";
import { AddPartnerDialog, PartnerEntry, PartnerTools, usePartners } from "@/features/partners/partners";
import { useShareRequests } from "@/features/profile-detail/profile-detail";
import { useRequests } from "./requests";
import { Thread } from "./thread";

const PATH = "/account/messages";
/** The conversations' timer while the live stream is down (shared/live). */
const LIST_POLL_MS = 60_000;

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
  const conversations = useResource(() => messagesApi.conversations(), {
    initial: null as Conversation[] | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
  const list = conversations.data;
  const setList = conversations.setData;
  // Read again the moment a message comes, or one is read on another device (shared/live); quietly — a read
  // that fails waits for the next. A slow timer only while the live stream is down.
  useLive(
    ["messages", "partners"],
    () => {
      messagesApi.conversations().then(
        (rows) => {
          setFailure("");
          setList(rows);
        },
        () => undefined,
      );
    },
    LIST_POLL_MS,
  );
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
  // A distribution's own filter (MessengerFilters), picked as the core's are; the core's it leaves out.
  const extension = useContext(MessengerFilters);
  const own = extension.filters?.find((f) => f.key === search.get("f"));
  const shows = (key: "unread" | "partners" | "requests") => !extension.hide?.includes(key);
  const pickedRequest = asking ? picked : "";
  const partners = usePartners();
  const asked = useRequests();
  const shares = useShareRequests();
  const requests = { ...asked, rows: [...partners.requests, ...shares, ...asked.rows].sort((a, b) => b.at.localeCompare(a.at)) };
  const [adding, setAdding] = useState(false);
  // An app's marks on the list (ConversationMarks): a row's state, and what waits on the reader over the list.
  const marks = (useContext(ConversationMarks) ?? noMarks)();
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
  // A partner, or a request about one, is read in that partner's conversation: everything between the two in
  // one place (the app's cards among the messages, ThreadCards). Opened for them when there is none yet.
  const [partyOfRequest, setPartyOfRequest] = useState<Record<string, string | null>>({});
  const threadParty = (() => {
    if (mode === "partners") return partners.active.find((p) => p.id === picked)?.party_id ?? null;
    if (asking && picked) return partyOfRequest[picked] ?? null;
    return null;
  })();
  const partyThread = threadParty ? list?.find((c) => partyOf(c, home) === threadParty) : undefined;
  useEffect(() => {
    if (!asking || !picked || picked in partyOfRequest) return;
    const row = requests.rows.find((r) => r.key === picked) as { partner?: () => Promise<string | null> } | undefined;
    if (!row) return;
    if (!row.partner) return setPartyOfRequest((m) => ({ ...m, [picked]: null }));
    row.partner().then(
      (party) => setPartyOfRequest((m) => ({ ...m, [picked]: party && partners.active.some((p) => p.party_id === party) ? party : null })),
      () => setPartyOfRequest((m) => ({ ...m, [picked]: null })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once a request
  }, [asking, picked, requests.rows.length, partners.active.length]);
  // A request read in its partner's conversation is read.
  useEffect(() => {
    if (!asking || !picked || !partyThread) return;
    (requests.rows.find((r) => r.key === picked) as { seen?: () => void } | undefined)?.seen?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a request opened there
  }, [asking, picked, partyThread?.id]);
  const [opening, setOpening] = useState("");
  useEffect(() => {
    if (!threadParty || partyThread || !list || opening === threadParty) return;
    const partner = partners.active.find((p) => p.party_id === threadParty);
    if (!partner) return;
    setOpening(threadParty);
    partnersApi.message(partner.id).then(
      () => void conversations.reload(),
      () => undefined,
    );
  }, [threadParty, partyThread, list, opening, partners.active, conversations]);
  const shownPartners = partners.active.filter((p) => !needle || `${p.name} ${p.label}`.toLowerCase().includes(needle));
  const openPartner = mode === "partners" ? partners.active.find((p) => p.id === picked) : undefined;
  // A computer opens on the first one (as Messenger does): the list's first conversation, partner or request.
  // A phone's list is its own screen, so nothing opens there by itself.
  const phone = usePhone();
  const first = mode === "partners" ? shownPartners[0]?.id : asking ? shownRequests[0]?.key : shown?.[0]?.id;
  const open = mode ? picked : openId;
  useEffect(() => {
    if (phone || elsewhere || open || !first || own) return;
    if (mode) pick(mode, first);
    else select(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the list has a first and nothing is open
  }, [phone, elsewhere, open, first, mode]);
  // What waits on this workspace's answer, on the chip.
  const waiting = requests.rows.filter((row) => !row.sent && row.bucket === "pending").length;
  const unreadCount = list?.filter((c) => c.unread > 0).length ?? 0;
  const threadOf = (c: Conversation, back: () => void) => (
    <Thread
      key={c.id}
      conversation={c}
      title={titleOf(c, home, me?.id)}
      me={me!.id}
      home={home}
      mayBlock={!home && c.kind === "org" && can("messages.reply")}
      onBack={back}
      onChange={(change) => patch(c.id, change)}
      onLeft={() => {
        back();
        setList((rows) => rows?.filter((r) => r.id !== c.id) ?? rows);
      }}
      aside={(() => {
        const party = partyOf(c, home);
        const partner = party ? partners.active.find((p) => p.party_id === party) : undefined;
        return partner ? <PartnerTools partner={partner} state={partners} onEnded={back} /> : undefined;
      })()}
    />
  );

  return (
    <>
      <MessagesShell
        label={t("messages.view.title")}
        hint={partners.manage ? t("messages.view.add_hint") : undefined}
        search={query}
        onSearch={setQuery}
        placeholder={t(mode ? "base.action.search" : "messages.field.search")}
        showDetail={own ? !!picked : asking ? !!openRequest : mode === "partners" ? !!openPartner : !!openId}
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
          ) : null
        }
        // Adding a partner floats at the list's foot, a round button as a phone's «+».
        fab={
          partners.manage ? (
            <button
              type="button"
              onClick={() => setAdding(true)}
              aria-label={t("partners.action.add")}
              title={t("partners.action.add")}
              className="grid size-14 place-items-center rounded-full bg-accent text-on-accent shadow-lg outline-none hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 max-md:flex max-md:h-[52px] max-md:w-auto max-md:gap-2 max-md:ps-3.5 max-md:pe-[18px] max-md:text-[15px] max-md:font-extrabold"
            >
              <UserPlus className="size-6 max-md:size-5" aria-hidden />
              {/* On a phone it says what it does, as the design's «+ Харилцагч нэмэх». */}
              <span className="md:hidden">{t("partners.action.add")}</span>
            </button>
          ) : null
        }
        top={
          <>
            {/* The filters as one tray, as the board's menus: the one shown its icon and name, the rest their icon. */}
            <div className="px-4 pb-2">
              <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-background-muted p-1 max-md:w-auto max-md:gap-1.5 max-md:rounded-none max-md:bg-transparent max-md:p-0">
                {(
                  [
                    ["all", !mode && !own && !unreadOnly, t("messages.filter.all"), 0, <MessagesSquare key="i" />],
                    ["unread", !mode && !own && unreadOnly, t("messages.state.unread"), unreadCount, <Mail key="i" />],
                    ["partners", mode === "partners", t("partners.view.title"), 0, <Users key="i" />],
                    ["requests", asking, t("web.inbox.requests"), waiting, <CircleCheck key="i" />],
                  ] as const
                )
                  .filter(([key]) => key === "all" || shows(key))
                  .map(([key, on, label, n, icon]) => (
                    <Chip
                      key={key}
                      on={on}
                      label={label}
                      n={n}
                      icon={icon}
                      onClick={() => {
                        setUnreadOnly(key === "unread");
                        if (key === "requests" || key === "partners") pick(key);
                        else if (mode || own) select("");
                      }}
                    />
                  ))}
                {extension.filters?.map((f) => (
                  <OwnChip key={f.key} filter={f} on={f === own} onPick={() => pick(f.key)} />
                ))}
              </div>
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
            {own ? (
              <own.List query={query} picked={picked} onPick={(key) => pick(own.key, key)} />
            ) : mode === "partners" ? (
              <>
                {partners.failure ? (
                  <Alert variant="danger" className="m-2">
                    {partners.failure}
                  </Alert>
                ) : null}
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
                {!needle && !unreadOnly ? marks.turn : null}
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
                        {marks.tag({ ...c, kind: partyOf(c, home) ? "partner" : c.kind, party_id: partyOf(c, home) })}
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
          ) : own ? (
            picked ? (
              <own.Detail key={picked} picked={picked} onBack={() => pick(own.key)} />
            ) : (
              <MessagesEmpty icon={<MessageCircle />} title={own.label} />
            )
          ) : mode === "partners" ? (
            openPartner ? (
              partyThread && me ? (
                threadOf(partyThread, () => pick("partners"))
              ) : (
                <MessagesEmpty icon={<MessageCircle />} title={t("messages.view.pick")} />
              )
            ) : (
              <MessagesEmpty icon={<Users />} title={t(partners.active.length ? "partners.field.search" : "partners.empty.active")} />
            )
          ) : asking ? (
            openRequest ? (
              partyThread && me ? (
                threadOf(partyThread, () => pickRequest(""))
              ) : (
                <RequestDetail row={openRequest} sent={openRequest.sent} onBack={() => pickRequest("")} />
              )
            ) : (
              <MessagesEmpty icon={<CircleCheck />} title={t(requests.rows.length ? "web.requests.pick" : "web.inbox.none")} />
            )
          ) : current && me ? (
            threadOf(current, () => select(""))
          ) : (
            <MessagesEmpty
              icon={<MessageCircle />}
              title={t(openId && list ? "messages.view.not_found" : list?.length === 0 ? "messages.view.empty" : "messages.view.pick")}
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
    </>
  );
}

const noMarks = (): { tag: (c: unknown) => ReactNode; turn?: ReactNode } => ({ tag: () => null });

/** A filter in the tray: shown, its icon and name (and count); else its icon alone, the count a badge on it. */
function Chip({ on, label, n, icon, onClick }: { on: boolean; label: string; n: number; icon?: ReactNode; onClick: () => void }) {
  const named = on || !icon;
  // A phone's chips are words (design 5в): each its name and count, the one shown dark; a computer's the tray's icons.
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={n ? `${label} ${n}` : label}
      title={label}
      onClick={onClick}
      className={cn(
        "relative flex h-9 flex-none items-center justify-center gap-2 rounded-xl text-[14px] font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]",
        "max-md:h-11 max-md:w-auto max-md:gap-1.5 max-md:rounded-[22px] max-md:border max-md:px-3 max-md:font-bold max-md:shadow-none",
        named ? "px-3" : "w-10",
        on
          ? "bg-accent-soft text-accent-subtle-foreground shadow-sm max-md:border-foreground max-md:bg-foreground max-md:text-background"
          : "bg-surface text-foreground hover:bg-line max-md:border-line",
      )}
    >
      <span className="contents max-md:hidden">{icon}</span>
      <span className={named ? undefined : "md:hidden"}>{label}</span>
      {n ? (
        <>
          <span
            className={cn(
              "hidden h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-extrabold max-md:grid",
              on ? "bg-background text-foreground" : "bg-background-muted text-foreground",
            )}
          >
            {n > 99 ? "99+" : n}
          </span>
          {named ? (
            <span className="font-mono text-xs opacity-70 max-md:hidden">{n}</span>
          ) : (
            <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent max-md:hidden">
              {n > 99 ? "99+" : n}
            </span>
          )}
        </>
      ) : null}
    </button>
  );
}

/** A distribution's filter: its count is its own hook's. */
function OwnChip({ filter, on, onPick }: { filter: MessengerFilter; on: boolean; onPick: () => void }) {
  return <Chip on={on} label={filter.label} n={filter.useCount?.() ?? 0} icon={filter.icon} onClick={onPick} />;
}
