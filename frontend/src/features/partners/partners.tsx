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

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Handshake, MessageCircle, Plus } from "lucide-react";

import { Alert, Badge, Button, EmptyState, Skeleton, Tabs, TabsList, TabsTrigger } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { Initials, shortWhen } from "@/shared/messages-shell";
import { useAccess } from "@/shell/access";
import { ScreenTitle } from "@/shell/page-header";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { partnersApi, type Partner } from "./api";
import { ContactCard } from "./contact-card";
import { DetailsRequest } from "./details-request";
import { AddPartner, LabelDialog, partnerError } from "./partner-dialogs";

type Tab = "active" | "incoming" | "outgoing";

const inTab = (p: Partner, tab: Tab) =>
  tab === "active" ? p.status === "active" : p.status === "pending" && p.outgoing === (tab === "outgoing");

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
  const [busy, setBusy] = useState("");
  const partners = useResource(() => partnersApi.list(), {
    initial: null as Partner[] | null,
    onError: (error) => setFailure(partnerError(error, t)),
  });
  const list = partners.data;
  const developer = useResource(() => partnersApi.developer(), { initial: null as { id: string; slug: string; name: string } | null });
  const dev = developer.data;
  // Offered until there is a request either way or a partnership with it.
  const offerDeveloper = manage && !!dev && !!list && !list.some((p) => p.party_id === dev.id);
  const [tab, setTab] = useState<Tab>("active");
  const count = (which: Tab) => list?.filter((p) => inTab(p, which)).length ?? 0;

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

  const shown = list?.filter((p) => inTab(p, tab)) ?? [];
  const empty = {
    active: { title: t("partners.empty.active"), text: t("partners.empty.active_hint") },
    incoming: { title: t("partners.empty.incoming"), text: "" },
    outgoing: { title: t("partners.empty.outgoing"), text: "" },
  }[tab];

  return (
    <div className="flex w-full flex-col gap-5">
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

      {offerDeveloper && dev ? (
        // The words keep a readable width; too narrow for the button beside them, it goes under, full width.
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-accent-border bg-surface p-4">
          <div className="flex min-w-[16rem] flex-1 items-start gap-3">
            <Initials name={dev.name} square />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-xs font-semibold text-accent-subtle-foreground">{t("partners.developer.title")}</span>
              <b className="truncate text-sm text-foreground">{dev.name}</b>
              <span className="text-xs text-subtle">{t("partners.developer.text")}</span>
            </div>
          </div>
          <Button
            size="sm"
            className="max-sm:w-full"
            loading={busy === "developer"}
            onClick={() =>
              void act("developer", async () => {
                const r = await partnersApi.request({ slug: dev.slug, note: "" });
                setNotice(t(r.status === "active" ? "partners.message.now_partners" : "partners.message.sent"));
                setTab(r.status === "active" ? "active" : "outgoing");
              })
            }
          >
            <Handshake aria-hidden className="size-4" />
            {t("partners.developer.ask")}
          </Button>
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList variant="pills" aria-label={t("partners.view.title")}>
          {(["active", "incoming", "outgoing"] as const).map((which) => (
            <TabsTrigger key={which} value={which}>
              {t(`partners.tab.${which}`)}
              {count(which) > 0 ? <span className="ms-1.5 text-xs text-subtle">{count(which)}</span> : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {list === null && !failure ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          title={empty.title}
          description={empty.text || undefined}
          action={
            tab === "active" && manage ? (
              <Button variant="secondary" onClick={() => setAdding(true)}>
                {t("partners.action.add")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {shown.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
              <Initials name={p.name} square={p.kind === "organisation"} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="truncate text-sm text-foreground">{p.name}</b>
                  <Badge tone={p.kind === "organisation" ? "info" : "neutral"}>{t(`partners.kind.${p.kind}`)}</Badge>
                  {p.label ? <Badge variant="outline">{p.label}</Badge> : null}
                </div>
                {p.note && p.status === "pending" ? <p className="m-0 text-sm text-subtle">“{p.note}”</p> : null}
                <span className="text-xs text-subtle">{shortWhen(p.responded_at ?? p.created_at)}</span>
              </div>
              {manage ? (
                <div className="flex flex-wrap gap-2">
                  {tab === "incoming" ? (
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
                  ) : (
                    <>
                      {tab === "active" && write ? (
                        <Button
                          size="sm"
                          loading={busy === `m:${p.id}`}
                          onClick={async () => {
                            setBusy(`m:${p.id}`);
                            try {
                              const c = await partnersApi.message(p.id);
                              router.push(`/account/messages?c=${encodeURIComponent(c.id)}`);
                            } catch (error) {
                              setFailure(partnerError(error, t));
                              setBusy("");
                            }
                          }}
                        >
                          <MessageCircle aria-hidden className="size-4" />
                          {t("partners.action.message")}
                        </Button>
                      ) : null}
                      {tab === "active" ? (
                        <Button size="sm" variant="secondary" onClick={() => setAsking(p)}>
                          {t("details.action.ask")}
                        </Button>
                      ) : null}
                      {tab === "active" ? (
                        <Button size="sm" variant="secondary" onClick={() => setLabelling(p)}>
                          {t("partners.field.label")}
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy === p.id}
                        onClick={() => void act(p.id, () => partnersApi.end(p.id))}
                      >
                        {t(tab === "active" ? "partners.action.end" : "partners.action.cancel")}
                      </Button>
                    </>
                  )}
                </div>
              ) : null}
              {p.status === "active" ? (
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

      <AddPartner
        open={adding}
        onClose={() => setAdding(false)}
        onSent={(status) => {
          setAdding(false);
          setNotice(t(status === "active" ? "partners.message.now_partners" : "partners.message.sent"));
          setTab(status === "active" ? "active" : "outgoing");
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
