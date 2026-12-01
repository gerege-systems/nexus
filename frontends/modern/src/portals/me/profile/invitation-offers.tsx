"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харьяалагдах байгууллага»'s offers: the organisations that invited this person by their e-ID while they already had
// an account. Signing in does not make them a member; they join or decline here. Nothing is drawn while the list is
// loading or when there is no offer, as with the join requests beside it.

import { useState } from "react";
import { Check, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { describeError } from "@/shared/api/error";
import { formatDay } from "@/shared/datetime";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { invitationOffersApi, type InvitationOffer } from "./api";

export function InvitationOffers() {
  const { t } = useI18n();
  const offers = useResource(async () => (await invitationOffersApi.list()).invitations || [], { initial: [] as InvitationOffer[] });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [joined, setJoined] = useState("");

  async function answer(offer: InvitationOffer, accept: boolean) {
    setBusy(offer.id);
    setError("");
    try {
      await invitationOffersApi.answer(offer.id, accept);
      if (accept) setJoined(offer.organisation);
      await offers.reload();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    } finally {
      setBusy("");
    }
  }

  function detail(offer: InvitationOffer) {
    return `${offer.role || t("join.offer.member")} · ${t("join.offer.until", { date: formatDay(offer.expires_at) })}`;
  }

  if (offers.loading || (!offers.failed && offers.data.length === 0 && !joined)) return null;
  return (
    <div className="space-y-2 border-t border-line px-4 py-3">
      <p className="text-xs font-semibold text-muted">{t("join.offer.title")}</p>
      {offers.failed && <Alert variant="danger">{t("join.offer.failed")}</Alert>}
      {joined && <Alert variant="success">{t("join.offer.joined", { name: joined })}</Alert>}
      {error && <Alert variant="danger">{error}</Alert>}
      <ul className="divide-y divide-line">
        {offers.data.map((offer) => (
          <li key={offer.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <b className="block truncate text-foreground">{offer.organisation}</b>
              <span className="text-xs text-muted">{detail(offer)}</span>
            </span>
            <span className="flex gap-2">
              <Button size="sm" leadingIcon={<Check />} loading={busy === offer.id} onClick={() => void answer(offer, true)}>
                {t("join.offer.join")}
              </Button>
              <Button size="sm" variant="outline" leadingIcon={<X />} disabled={!!busy} onClick={() => void answer(offer, false)}>
                {t("join.offer.decline")}
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
