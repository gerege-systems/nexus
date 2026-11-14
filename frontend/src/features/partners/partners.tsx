"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харилцагчид» inside «Мессеж» (features/messages/messenger), as a messenger keeps its contacts beside the
// chats: the partners are a filter of the one list, the one picked on the right with what can be done with
// it; a connection request either way is a row of «Хүсэлт». A partner is outside the wall — the staff are
// the members (/settings/members); a member cannot be their own organisation's partner.

import { useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { ListPlus, MessageCircle } from "lucide-react";

import { Alert, Badge, Button } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useLive } from "@/shared/live";
import { useI18n } from "@/shared/i18n";
import { Face, MessagesHead, PartnerAction, rowClass } from "@/shared/messages-shell";
import { requestState, type RequestRow } from "@/shared/request-table";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import { partnersApi, type Partner } from "./api";
import { ContactCard } from "./contact-card";
import { DetailsRequest } from "./details-request";
import { AddPartner, LabelDialog, partnerError } from "./partner-dialogs";

export function usePartners() {
  const { t } = useI18n();
  const { me, can } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  // At home the person decides for themselves; in an organisation, whoever holds partners.manage.
  const manage = home || can("partners.manage");
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const partners = useResource(() => partnersApi.list(), {
    initial: null as Partner[] | null,
    onError: (error) => setFailure(partnerError(error, t)),
  });
  const list = partners.data;
  // Read again the moment a partnership is asked, answered or ended — on either side, on any device
  // (shared/live).
  const setList = partners.setData;
  useLive(["partners"], () => void partnersApi.list().then(setList, () => undefined));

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
  const kindOf = (p: { kind: Partner["kind"] }) => t(`partners.kind.${p.kind}`);

  // The connection requests, as «Хүсэлт»'s rows: answered (or withdrawn) right there.
  const requests: (RequestRow & { sent: boolean })[] = (list ?? [])
    .filter((p) => p.status === "pending")
    .map((p) => ({
      key: `partner:${p.id}`,
      sent: p.outgoing,
      at: p.created_at,
      title: t("partners.tab.incoming"),
      detail: p.note || undefined,
      party: p.name,
      app: kindOf(p),
      ...requestState("PENDING", t),
      actions: !manage ? undefined : p.outgoing ? (
        <Button size="sm" variant="secondary" loading={busy === p.id} onClick={() => void act(p.id, () => partnersApi.end(p.id))}>
          {t("partners.action.cancel")}
        </Button>
      ) : (
        <span className="flex gap-2">
          <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => void act(p.id, () => partnersApi.decline(p.id))}>
            {t("partners.action.decline")}
          </Button>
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
        </span>
      ),
    }));

  return {
    home,
    manage,
    list,
    active: list?.filter((p) => p.status === "active") ?? [],
    requests,
    failure,
    notice,
    setNotice,
    busy,
    act,
    kindOf,
    setData: partners.setData,
    reload: () => partnersApi.list().then(partners.setData, () => undefined),
  };
}

export type PartnersState = ReturnType<typeof usePartners>;

/** A partner in the list: their face, name, kind and this side's label. */
export function PartnerEntry({ partner, state, on, onPick }: { partner: Partner; state: PartnersState; on: boolean; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} aria-current={on || undefined} className={rowClass(on)}>
      <Face name={partner.name} size={48} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-[15px] font-medium">{partner.name}</b>
        <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-subtle">
          {state.kindOf(partner)}
          {partner.label ? <Badge variant="outline">{partner.label}</Badge> : null}
        </span>
      </span>
    </button>
  );
}

/**
 * What this side can do about a partner, as the conversation's «i» panel shows it (the conversation is where a
 * partner is read): their contact as they share it, ours shared or not, details asked, our label, the end.
 */
export function PartnerTools({ partner, state, onEnded }: { partner: Partner; state: PartnersState; onEnded: () => void }) {
  const { t } = useI18n();
  const [labelling, setLabelling] = useState(false);
  return (
    <div className="flex w-full flex-col gap-3">
      <ContactCard
        partner={partner}
        manage={state.manage}
        onShared={(share) => state.setData((list) => (list ?? []).map((x) => (x.id === partner.id ? { ...x, shares: share } : x)))}
      />
      <Button variant="outline" onClick={() => setLabelling(true)}>
        {t("partners.field.label")}
      </Button>
      {state.manage ? (
        <Button
          variant="outline"
          className="text-danger"
          loading={state.busy === partner.id}
          onClick={() =>
            void state.act(partner.id, async () => {
              await partnersApi.end(partner.id);
              onEnded();
            })
          }
        >
          {t("partners.action.end")}
        </Button>
      ) : null}
      <LabelDialog
        key={labelling ? partner.id : ""}
        id={labelling ? partner.id : null}
        current={partner.label}
        onClose={() => setLabelling(false)}
        onSaved={(label) => {
          setLabelling(false);
          state.setData((list) => (list ?? []).map((p) => (p.id === partner.id ? { ...p, label } : p)));
        }}
      />
    </div>
  );
}

/**
 * «Мэдээлэл», floating over the partner's messages (designs А1–А5): asks them for details; the request goes into the
 * conversation as a card (features/profile-detail/share-card). Whoever may manage partners.
 */
export function AskDetails({ partner }: { partner: Partner }) {
  const { t } = useI18n();
  const { me, can } = useAccess();
  const [asking, setAsking] = useState(false);
  if (!isHome({ kind: me?.workspace_kind }) && !can("partners.manage")) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="group flex min-w-14 flex-col items-center gap-1 rounded-xl whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="grid size-[52px] place-items-center rounded-full bg-accent text-on-accent shadow-lg group-hover:bg-accent-hover">
          <ListPlus className="size-6" aria-hidden />
        </span>
        <span className="text-[12px] font-bold text-accent">{t("details.ask.button")}</span>
      </button>
      <DetailsRequest partner={asking ? partner : null} onClose={() => setAsking(false)} onSent={() => setAsking(false)} />
    </>
  );
}

/** The partner picked: who they are, their contact info as they share it, and what this side can do. */
export function PartnerDetail({ partner, state, onBack }: { partner: Partner; state: PartnersState; onBack: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { can } = useAccess();
  const partnerAction = useContext(PartnerAction);
  // Writing to a partner is answering for the workspace (messages.reply).
  const write = state.home || can("messages.reply");
  const [asking, setAsking] = useState(false);
  const [labelling, setLabelling] = useState(false);
  const [failure, setFailure] = useState("");
  const [opening, setOpening] = useState(false);

  const message = async () => {
    setOpening(true);
    try {
      const c = await partnersApi.message(partner.id);
      router.push(`/account/messages?c=${encodeURIComponent(c.id)}`);
    } catch (error) {
      setFailure(partnerError(error, t));
      setOpening(false);
    }
  };

  return (
    <>
      <MessagesHead
        mark={<Face name={partner.name} />}
        title={partner.name}
        sub={[state.kindOf(partner), partner.label].filter(Boolean).join(" · ")}
        end={
          write ? (
            <Button size="sm" loading={opening} onClick={() => void message()}>
              <MessageCircle aria-hidden className="size-4" />
              {t("partners.action.message")}
            </Button>
          ) : null
        }
        onBack={onBack}
      />
      <div className="min-h-0 flex-1 overflow-y-auto bg-background-subtle p-7">
        <div className="flex max-w-[640px] flex-col gap-5">
          {failure ? <Alert variant="danger">{failure}</Alert> : null}
          <ContactCard
            partner={partner}
            manage={state.manage}
            onShared={(share) => state.setData((list) => (list ?? []).map((x) => (x.id === partner.id ? { ...x, shares: share } : x)))}
          />
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => setAsking(true)}>
              {t("details.action.ask")}
            </Button>
            <Button variant="outline" onClick={() => setLabelling(true)}>
              {t("partners.field.label")}
            </Button>
            {state.manage ? (
              <Button
                variant="outline"
                className="text-danger"
                loading={state.busy === partner.id}
                onClick={() =>
                  void state.act(partner.id, async () => {
                    await partnersApi.end(partner.id);
                    onBack();
                  })
                }
              >
                {t("partners.action.end")}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      {/* The distribution's own action on this partner (PartnerAction), floating over the card's foot. */}
      {partnerAction && partner.status === "active" ? (
        <div className="relative h-0">
          <div className="absolute end-4 bottom-4">{partnerAction({ name: partner.name, kind: partner.kind, where: "card" })}</div>
        </div>
      ) : null}
      <DetailsRequest
        partner={asking ? partner : null}
        onClose={() => setAsking(false)}
        onSent={() => {
          setAsking(false);
          state.setNotice(t("details.message.sent"));
        }}
      />
      <LabelDialog
        key={labelling ? partner.id : ""}
        id={labelling ? partner.id : null}
        current={partner.label}
        onClose={() => setLabelling(false)}
        onSaved={(label) => {
          setLabelling(false);
          state.setData((list) => (list ?? []).map((p) => (p.id === partner.id ? { ...p, label } : p)));
        }}
      />
    </>
  );
}

/** «Харилцагч нэмэх»: by an organisation's name, or a person's @username or verified phone. */
export function AddPartnerDialog({ open, state, onClose }: { open: boolean; state: PartnersState; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <AddPartner
      open={open}
      onClose={onClose}
      onSent={(status) => {
        onClose();
        state.setNotice(t(status === "active" ? "partners.message.now_partners" : "partners.message.sent"));
        void state.reload();
      }}
    />
  );
}
