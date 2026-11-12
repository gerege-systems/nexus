"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An active partner's contact card, as LinkedIn's «Contact info»: the partner's
// details when they share them, and this side's own switch for whether it
// shares. An organisation shares its profile by default; a person chooses.

import { useState } from "react";
import { Globe, Mail, MapPin, Phone } from "lucide-react";

import { Button, Switch } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { partnersApi, type Contact, type Partner } from "./api";
import { partnerError } from "./partner-dialogs";

export function ContactCard({ partner, manage, onShared }: { partner: Partner; manage: boolean; onShared: (share: boolean) => void }) {
  const { t } = useI18n();
  const [card, setCard] = useState<Contact | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setBusy(true);
    setFailure("");
    try {
      setCard(await partnersApi.contact(partner.id));
    } catch (error) {
      setFailure(partnerError(error, t));
    } finally {
      setBusy(false);
    }
  };

  const share = async (on: boolean) => {
    setFailure("");
    try {
      await partnersApi.share(partner.id, on);
      onShared(on);
    } catch (error) {
      setFailure(partnerError(error, t));
    }
  };

  const rows = card
    ? [
        { icon: Phone, value: card.phone, href: card.phone ? `tel:${card.phone}` : "" },
        { icon: Mail, value: card.email, href: card.email ? `mailto:${card.email}` : "" },
        { icon: Globe, value: card.website, href: /^https?:\/\//.test(card.website ?? "") ? card.website! : "" },
        { icon: MapPin, value: card.address, href: "" },
      ].filter((r) => r.value)
    : [];

  return (
    <div className="flex basis-full flex-col gap-3 border-t border-line pt-3">
      {partner.they_share ? (
        card ? (
          <div className="grid gap-2 text-sm">
            {card.registration_number ? (
              <div className="text-subtle">
                {t("partners.contact.registration")}: <span className="text-foreground">{card.registration_number}</span>
              </div>
            ) : null}
            {rows.length === 0 ? <p className="m-0 text-subtle">{t("partners.contact.empty")}</p> : null}
            {rows.map(({ icon: Icon, value, href }) => (
              <div key={value} className="flex items-center gap-2 text-foreground">
                <Icon aria-hidden className="size-4 text-subtle" />
                {href ? (
                  <a
                    className="text-accent hover:underline"
                    href={href}
                    target={href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                  >
                    {value}
                  </a>
                ) : (
                  <span>{value}</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Button size="sm" variant="ghost" className="self-start" loading={busy} onClick={() => void show()}>
            {t("partners.contact.show")}
          </Button>
        )
      ) : (
        <p className="m-0 text-sm text-subtle">{t("partners.contact.not_shared")}</p>
      )}
      {manage ? (
        <Switch
          size="sm"
          checked={partner.shares}
          onCheckedChange={(on) => void share(on)}
          label={t("partners.contact.share_mine")}
          description={t(partner.shares ? "partners.contact.sharing" : "partners.contact.not_sharing")}
        />
      ) : null}
      {failure ? <p className="m-0 text-sm text-danger">{failure}</p> : null}
    </div>
  );
}
