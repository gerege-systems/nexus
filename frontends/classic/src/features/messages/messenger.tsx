"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мессеж» (/account/messages): the conversation list beside the open thread, picked by ?c=. In a home, the
// citizen's threads with organisations; in an organisation, its staff's and the citizens' the person may see.
// On a phone the thread takes the list's place. One list, no other screens (2026-11-14): what waits on an answer
// (a connection, an app's request) on top, then the conversations, then a partner not written to yet. A request
// about a partner is a card in that partner's chat, not a row (?f=requests&r= and ?f=partners&r= still open them).
// The list is read again on the live stream (shared/live); what the open thread does is patched in place.

import { useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, Mail, MessageCircle, MessagesSquare, UserPlus, Users } from "lucide-react";

import { Alert, Button, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useLive } from "@/shared/live";
import { useI18n } from "@/shared/i18n";
import { ConversationMarks, Face, MessagesEmpty, MessagesShell, MessengerFilters, shortWhen } from "@/shared/messages-shell";
import { partnersApi } from "@/features/partners/api";
import { usePhone } from "@/shared/hooks/use-phone";
import { RequestDetail, RequestEntry } from "@/shared/request-table";
import { useAccess } from "@/shell/access";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { messagesApi, partyOf, type Conversation } from "./api";
import { AddPartnerDialog, AskDetails, PartnerEntry, PartnerTools, usePartners } from "@/features/partners/partners";
import { useShareRequests } from "@/features/profile-detail/profile-detail";
import { useWide } from "@/shared/board-side";
import { useRequests } from "./requests";
import { Chip, FilterPane, OwnChip, type View } from "./messenger-filters";
import { Thread } from "./thread";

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
  // The person's (/account/messages) or an organisation's (/org/<slug>/messages): the links stay where it is.
  const PATH = (usePathname() ?? "").match(/^.*?\/messages(?=\/|$)/)?.[0] ?? "/account/messages";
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
  // that fails waits for the next.
  useLive(["messages", "partners"], () => {
    messagesApi.conversations().then(
      (rows) => {
        setFailure("");
        setList(rows);
      },
      () => undefined,
    );
  });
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
  // A link that names another workspace (a notification's &w=) is read there: a request or a partner is the
  // workspace's own. It is switched to at once, so a notification lands where it points (2026-11-14); failing
  // that, the switch is offered.
  const elsewhere = !!wanted && !!me && wanted !== me.tenant_id && (mode ? true : !!openId && !!list && !current);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!elsewhere || tried) return;
    setTried(true);
    void switchTo(wanted, true);
  }, [elsewhere, tried, wanted, switchTo]);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  // The list's filter (docarys-mn's «Чат»): by state — all, unread, waiting on an answer — or by who it is with.
  const [view, setView] = useState<View>("all");
  const wide = useWide();
  const kindOf = (c: Conversation): View =>
    c.kind === "staff" ? "staff" : c.kind === "partner" ? (c.party_kind === "personal" ? "person" : "org") : home ? "org" : "person";
  const fits = (c: Conversation, v: View) =>
    v === "all" ? true : v === "unread" ? c.unread > 0 : v === "waiting" ? false : kindOf(c) === v;
  const shown = list?.filter((c) => fits(c, view) && (!needle || titleOf(c, home, me?.id).toLowerCase().includes(needle)));
  // Requests and partners not written to yet are rows of «Бүгд»; what waits on an answer, of «Хүлээгдэж буй» too.
  const extras = view === "all";
  const waiting = view === "all" || view === "waiting";
  const shownRequests = requests.rows.filter(
    (row) => !needle || `${row.title} ${row.detail ?? ""} ${row.party} ${row.app}`.toLowerCase().includes(needle),
  );
  const openRequest = requests.rows.find((row) => row.key === pickedRequest);
  const isPartner = (party?: string) => !!party && partners.active.some((p) => p.party_id === party);
  // In the list: what waits on an answer, unless it is a card in a partner's chat (a request for details) — on
  // this side's on top, what this side sent under the conversations.
  const waitingRows = shownRequests.filter((row) => row.bucket === "pending" && !isPartner((row as { party_id?: string }).party_id));
  // A partner not written to yet: a row, opened (and its conversation made) when picked.
  const unwritten = partners.active.filter(
    (p) => !list?.some((c) => partyOf(c, home) === p.party_id) && (!needle || `${p.name} ${p.label}`.toLowerCase().includes(needle)),
  );
  // A partner, or a request about one, is read in that partner's conversation: everything between the two in
  // one place (the app's cards among the messages, ThreadCards). Opened for them when there is none yet.
  const [partyOfRequest, setPartyOfRequest] = useState<Record<string, string | null>>({});
  const threadParty = (() => {
    if (mode === "partners") return partners.active.find((p) => p.id === picked)?.party_id ?? null;
    // Whether it is a partner is checked now, not when it was asked: the partners may load after.
    const party = asking && picked ? partyOfRequest[picked] : null;
    return party && partners.active.some((p) => p.party_id === party) ? party : null;
  })();
  const partyThread = threadParty ? list?.find((c) => partyOf(c, home) === threadParty) : undefined;
  useEffect(() => {
    if (!asking || !picked || picked in partyOfRequest) return;
    const row = requests.rows.find((r) => r.key === picked) as { partner?: () => Promise<string | null> } | undefined;
    if (!row) return;
    if (!row.partner) return setPartyOfRequest((m) => ({ ...m, [picked]: null }));
    row.partner().then(
      (party) => setPartyOfRequest((m) => ({ ...m, [picked]: party })),
      () => setPartyOfRequest((m) => ({ ...m, [picked]: null })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once a request
  }, [asking, picked, requests.rows.length]);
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
  const openPartner = mode === "partners" ? partners.active.find((p) => p.id === picked) : undefined;
  // A computer opens on the first one (as Messenger does): the list's first conversation, partner or request.
  // A phone's list is its own screen, so nothing opens there by itself.
  const phone = usePhone();
  const first = shown?.[0]?.id;
  const open = mode ? picked : openId;
  useEffect(() => {
    if (phone || elsewhere || open || !first || own) return;
    select(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the list has a first and nothing is open
  }, [phone, elsewhere, open, first, mode]);
  const unreadCount = list?.filter((c) => c.unread > 0).length ?? 0;
  // «Бүгд» counts every row it shows: the conversations, what waits on an answer, the partners not written to.
  const countOf = (v: View) =>
    v === "waiting"
      ? waitingRows.length
      : (list ?? []).filter((c) => fits(c, v)).length + (v === "all" ? waitingRows.length + unwritten.length : 0);
  // On a computer the filters are a column of their own, left of the list, each with its count (docarys-mn's «Чат»).
  const filterGroups: [string, [View, string, string][]][] = [
    [
      t("messages.filter.status"),
      [
        ["all", t("messages.filter.all"), "bg-success-solid"],
        ...(shows("unread") ? [["unread", t("messages.state.unread"), "bg-warning-solid"] as [View, string, string]] : []),
        ["waiting", t("messages.filter.waiting"), "bg-accent"],
      ],
    ],
    [
      t("messages.filter.kind"),
      (
        [
          ["org", t("messages.filter.org"), "bg-success-solid"],
          ["person", t("messages.filter.person"), "bg-success-solid"],
          ["staff", t("messages.filter.staff"), "bg-success-solid"],
        ] as [View, string, string][]
      ).filter(([v]) => v !== "staff" || countOf("staff") > 0),
    ],
  ];
  const filterPane = (
    <FilterPane
      groups={filterGroups}
      active={!mode && !own ? view : null}
      countOf={countOf}
      onPick={(v) => {
        setView(v);
        if (mode || own) select("");
      }}
      own={extension.filters?.map((f) => (
        <OwnChip key={f.key} filter={f} on={f === own} onPick={() => pick(f.key)} />
      ))}
    />
  );
  // A partner's conversation: their tools in the «i» panel, «+ Мэдээлэл» in the composer.
  const withPartner = (p: (typeof partners.active)[number] | undefined, back: () => void) =>
    p ? { aside: <PartnerTools partner={p} state={partners} onEnded={back} />, ask: <AskDetails partner={p} /> } : {};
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
      {...withPartner(
        partners.active.find((p) => p.party_id === partyOf(c, home)),
        back,
      )}
    />
  );

  return (
    <>
      <MessagesShell
        label={t("messages.view.title")}
        filters={wide ? filterPane : undefined}
        hint={partners.manage ? t("messages.view.add_hint") : undefined}
        search={query}
        onSearch={setQuery}
        placeholder={t(mode ? "base.action.search" : "messages.field.search")}
        showDetail={own ? !!picked : asking ? !!openRequest : mode === "partners" ? !!openPartner : !!openId}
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
          wide ? null : (
            <>
              {/* The filters as one tray, as the board's menus: the one shown its icon and name, the rest their icon.
                On a computer they are the column left of the list (filterPane). */}
              <div className="px-4 pb-2">
                <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-background-muted p-1 max-md:w-auto max-md:gap-1.5 max-md:rounded-none max-md:bg-transparent max-md:p-0">
                  {(
                    [
                      ["all", !mode && !own && view === "all", t("messages.filter.all"), 0, <MessagesSquare key="i" />],
                      ["unread", !mode && !own && view === "unread", t("messages.state.unread"), unreadCount, <Mail key="i" />],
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
                          setView(key);
                          if (mode || own) select("");
                        }}
                      />
                    ))}
                  {extension.filters?.map((f) => (
                    <OwnChip key={f.key} filter={f} on={f === own} onPick={() => pick(f.key)} />
                  ))}
                </div>
              </div>
            </>
          )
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
            ) : (
              <>
                {failure ? (
                  <Alert variant="danger" className="m-2">
                    {failure}
                  </Alert>
                ) : null}
                {list === null && !failure ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-2 h-12" />) : null}
                {!needle && extras ? marks.turn : null}
                {/* What waits on an answer and is not a partner's chat card: a connection, an app's request. */}
                {!waiting
                  ? null
                  : waitingRows
                      .filter((row) => !row.sent)
                      .map((row) => (
                        <RequestEntry
                          key={row.key}
                          row={row}
                          sent={row.sent}
                          on={row.key === pickedRequest}
                          onPick={() => pickRequest(row.key)}
                        />
                      ))}
                {shown?.length === 0 && !(waiting && waitingRows.length) ? (
                  <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{t("messages.view.empty")}</p>
                ) : null}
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
                      <Face name={name} size={40} />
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
                {!waiting
                  ? null
                  : waitingRows
                      .filter((row) => row.sent)
                      .map((row) => (
                        <RequestEntry key={row.key} row={row} sent on={row.key === pickedRequest} onPick={() => pickRequest(row.key)} />
                      ))}
                {!extras
                  ? null
                  : unwritten.map((p) => (
                      <PartnerEntry
                        key={p.id}
                        partner={p}
                        state={partners}
                        on={mode === "partners" && p.id === picked}
                        onPick={() => pick("partners", p.id)}
                      />
                    ))}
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
