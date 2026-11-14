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
import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";
import { Globe, Mail, MapPin, Phone } from "lucide-react";

import { Button, Switch } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { partnersApi, type Contact, type Partner } from "./api";
import { partnerError } from "./partner-dialogs";

export function ContactCard({ partner, manage, onShared }: { partner: Partner; manage: boolean; onShared: (share: boolean) => void }) {
  const { t, locale } = useI18n();
  const [card, setCard] = useState<Contact | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // Their open details, seen by being partners (migration 00220): a place as one «Хаяг» line.
  const open = useResource(() => partnersApi.open(partner.id).catch(() => []), { initial: [] as { code: string; value: string }[] });
  const catalog = useResource(
    () =>
      request<{ fields: { code: string; label_mn: string; label_en: string }[] }>("/profile-details/catalog").then(
        (c) => c.fields,
        () => [],
      ),
    { initial: [] as { code: string; label_mn: string; label_en: string }[] },
  );
  const labelOf = (code: string) => {
    const f = catalog.data.find((x) => x.code === code);
    return f ? (locale === "en" ? f.label_en : f.label_mn) : code;
  };
  const place = open.data.filter((v) => /\.address\.(province|district|khoroo|line)$/.test(v.code)).map((v) => v.value);
  const openRows = [
    // A name shown once: the platform's name only when it differs from the legal one.
    ...open.data
      .filter((v) => !/\.address\./.test(v.code))
      .filter((v, _, all) => !(v.code === "org.name" && all.some((o) => o.code === "org.legal_name" && o.value === v.value)))
      .map((v) => ({ label: labelOf(v.code), value: v.value })),
    ...(place.length ? [{ label: t("details.card.address"), value: place.join(", ") }] : []),
  ];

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
      {openRows.length ? (
        <div className="flex flex-col gap-2 text-sm">
          <span className="text-[12px] font-bold tracking-wide text-subtle uppercase">{t("partners.contact.open")}</span>
          {openRows.map((r) => (
            <div key={r.label} className="flex flex-col">
              <span className="text-[12px] text-subtle">{r.label}</span>
              <span className="break-words text-foreground">{r.value}</span>
            </div>
          ))}
        </div>
      ) : null}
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
