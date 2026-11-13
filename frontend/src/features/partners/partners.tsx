"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Түнш», in a home and in an organisation alike: the partners, the requests
// that came in, and the ones sent. A partner is outside the wall — the staff
// are the members (/settings/members); a member cannot be their own
// organisation's partner. A notification names its workspace with ?w=.

import { useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Handshake, MessageCircle, MoreHorizontal, Plus, Search } from "lucide-react";

import {
  Alert,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Skeleton,
} from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { Face, shortWhen } from "@/shared/messages-shell";
import { useAccess } from "@/shell/access";
import { ScreenTitle } from "@/shell/page-header";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { partnersApi, type Partner } from "./api";
import { ContactCard } from "./contact-card";
import { DetailsRequest } from "./details-request";
import { AddPartner, LabelDialog, partnerError } from "./partner-dialogs";

/** A part of the page, as a friends page has them: its title, how many, and its cards. */
function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 flex items-baseline gap-2 text-lg font-bold text-foreground">
        {title}
        {count ? <span className="text-sm font-semibold text-subtle">{count}</span> : null}
      </h2>
      {children}
    </section>
  );
}

/** A request or a suggestion: a big face, the name, and two buttons the card's width. */
function Card({ name, kind, line, children }: { name: string; kind: string; line?: string; children: ReactNode }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid aspect-[4/3] place-items-center bg-background-muted">
        <Face name={name} size={88} />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <b className="line-clamp-2 text-[15px] leading-snug text-foreground">{name}</b>
        <span className="text-xs text-subtle">{kind}</span>
        {line ? <p className="m-0 line-clamp-2 text-[13px] text-muted">“{line}”</p> : null}
        <div className="mt-auto flex flex-col gap-1.5 pt-2">{children}</div>
      </div>
    </li>
  );
}

const cards = "m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5";

export function Partners() {
  const { t } = useI18n();
  const { me, can } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  // At home the person decides for themselves; in an organisation, whoever holds partners.manage.
  const manage = home || can("partners.manage");
  // Writing to a partner is answering for the workspace, as «Харилцаа» has it (messages.reply).
  const write = home || can("messages.reply");
  const router = useRouter();
  const wanted = useSearchParams().get("w") ?? "";
  const { switchTo, switching } = useTenants(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [labelling, setLabelling] = useState<Partner | null>(null);
  const [asking, setAsking] = useState<Partner | null>(null);
  const [opened, setOpened] = useState("");
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [hideDeveloper, setHideDeveloper] = useState(false);
  const partners = useResource(() => partnersApi.list(), {
    initial: null as Partner[] | null,
    onError: (error) => setFailure(partnerError(error, t)),
  });
  const list = partners.data;
  const developer = useResource(() => partnersApi.developer(), { initial: null as { id: string; slug: string; name: string } | null });
  const dev = developer.data;
  // Offered until there is a request either way or a partnership with it.
  const offerDeveloper = manage && !hideDeveloper && !!dev && !!list && !list.some((p) => p.party_id === dev.id);

  const act = async (id: string, run: () => Promise<void>) => {
    setBusy(id);
    setFailure("");
    try {
      await run();
      partners.setData(await partnersApi.list());
    } catch (error) {
      setFailure(partnerError(error, t));
    } finally {
      setBusy("");
    }
  };

  const needle = query.trim().toLowerCase();
  const incoming = list?.filter((p) => p.status === "pending" && !p.outgoing) ?? [];
  const outgoing = list?.filter((p) => p.status === "pending" && p.outgoing) ?? [];
  const active = list?.filter((p) => p.status === "active") ?? [];
  const found = active.filter((p) => !needle || `${p.name} ${p.label}`.toLowerCase().includes(needle));
  const kindOf = (p: Partner) => t(`partners.kind.${p.kind}`);

  const message = async (p: Partner) => {
    setBusy(`m:${p.id}`);
    try {
      const c = await partnersApi.message(p.id);
      router.push(`/account/messages?c=${encodeURIComponent(c.id)}`);
    } catch (error) {
      setFailure(partnerError(error, t));
      setBusy("");
    }
  };

  return (
    <div className="flex w-full flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <ScreenTitle icon={<Handshake />} title={t("partners.view.title")} subtitle={t("partners.view.subtitle")} />
        {manage ? (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden className="size-4" />
            {t("partners.action.add")}
          </Button>
        ) : null}
      </div>

      {wanted && me && wanted !== me.tenant_id ? (
        <Alert variant="info">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {t("partners.view.elsewhere")}
            <Button size="sm" loading={switching} onClick={() => void switchTo(wanted, true)}>
              {t("partners.action.switch")}
            </Button>
          </div>
        </Alert>
      ) : null}
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      {incoming.length > 0 ? (
        <Section title={t("partners.tab.incoming")} count={incoming.length}>
          <ul className={cards}>
            {incoming.map((p) => (
              <Card key={p.id} name={p.name} kind={`${kindOf(p)} · ${shortWhen(p.created_at)}`} line={p.note}>
                {manage ? (
                  <>
                    <Button
                      size="sm"
                      loading={busy === p.id}
                      onClick={() =>
                        void act(p.id, async () => {
                          await partnersApi.accept(p.id);
                          setNotice(t("partners.message.now_partners"));
                        })
                      }
                    >
                      {t("partners.action.accept")}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy === p.id}
                      onClick={() => void act(p.id, () => partnersApi.decline(p.id))}
                    >
                      {t("partners.action.decline")}
                    </Button>
                  </>
                ) : null}
              </Card>
            ))}
          </ul>
        </Section>
      ) : null}

      {offerDeveloper && dev ? (
        <Section title={t("partners.section.suggested")}>
          <ul className={cards}>
            <Card name={dev.name} kind={t("partners.developer.title")}>
              <Button
                size="sm"
                loading={busy === "developer"}
                onClick={() =>
                  void act("developer", async () => {
                    const r = await partnersApi.request({ slug: dev.slug, note: "" });
                    setNotice(t(r.status === "active" ? "partners.message.now_partners" : "partners.message.sent"));
                  })
                }
              >
                {t("partners.action.become")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setHideDeveloper(true)}>
                {t("partners.action.remove")}
              </Button>
            </Card>
          </ul>
        </Section>
      ) : null}

      <Section title={t("partners.section.all")} count={active.length}>
        {active.length > 0 ? (
          <label className="relative max-w-sm">
            <span className="sr-only">{t("partners.field.search")}</span>
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-subtle" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("partners.field.search")}
              className="h-10 w-full rounded-full border-0 bg-background-muted pr-3 pl-9 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        ) : null}
        {list === null && !failure ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : active.length === 0 ? (
          <EmptyState
            title={t("partners.empty.active")}
            description={t("partners.empty.active_hint")}
            action={
              manage ? (
                <Button variant="secondary" onClick={() => setAdding(true)}>
                  {t("partners.action.add")}
                </Button>
              ) : undefined
            }
          />
        ) : found.length === 0 ? (
          <p className="m-0 text-sm text-subtle">{t("partners.empty.search")}</p>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {found.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                <Face name={p.name} size={72} className="rounded-xl" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <b className="truncate text-[15px] text-foreground">{p.name}</b>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-subtle">
                    {kindOf(p)}
                    {p.label ? <Badge variant="outline">{p.label}</Badge> : null}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {write ? (
                    <Button size="sm" variant="secondary" loading={busy === `m:${p.id}`} onClick={() => void message(p)}>
                      <MessageCircle aria-hidden className="size-4" />
                      {t("partners.action.message")}
                    </Button>
                  ) : null}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={t("partners.action.more")}
                        title={t("partners.action.more")}
                        className="grid size-9 place-items-center rounded-full text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MoreHorizontal className="size-5" aria-hidden />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setOpened(opened === p.id ? "" : p.id)}>
                        {t("partners.contact.title")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAsking(p)}>{t("details.action.ask")}</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setLabelling(p)}>{t("partners.field.label")}</DropdownMenuItem>
                      {manage ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-danger" onSelect={() => void act(p.id, () => partnersApi.end(p.id))}>
                            {t("partners.action.end")}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {opened === p.id ? (
                  <ContactCard
                    partner={p}
                    manage={manage}
                    onShared={(share) => partners.setData((list ?? []).map((x) => (x.id === p.id ? { ...x, shares: share } : x)))}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {outgoing.length > 0 ? (
        <Section title={t("partners.section.sent")} count={outgoing.length}>
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {outgoing.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                <Face name={p.name} size={48} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="truncate text-sm text-foreground">{p.name}</b>
                  <span className="text-xs text-subtle">
                    {kindOf(p)} · {shortWhen(p.created_at)}
                  </span>
                </div>
                {manage ? (
                  <Button size="sm" variant="secondary" loading={busy === p.id} onClick={() => void act(p.id, () => partnersApi.end(p.id))}>
                    {t("partners.action.cancel")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <AddPartner
        open={adding}
        onClose={() => setAdding(false)}
        onSent={(status) => {
          setAdding(false);
          setNotice(t(status === "active" ? "partners.message.now_partners" : "partners.message.sent"));
          void partnersApi.list().then(partners.setData, () => undefined);
        }}
      />
      <DetailsRequest
        partner={asking}
        onClose={() => setAsking(null)}
        onSent={() => {
          setAsking(null);
          setNotice(t("details.message.sent"));
        }}
      />
      <LabelDialog
        key={labelling?.id ?? ""}
        id={labelling?.id ?? null}
        current={labelling?.label ?? ""}
        onClose={() => setLabelling(null)}
        onSaved={(label) => {
          const id = labelling?.id;
          setLabelling(null);
          partners.setData((list ?? []).map((p) => (p.id === id ? { ...p, label } : p)));
        }}
      />
    </div>
  );
}
