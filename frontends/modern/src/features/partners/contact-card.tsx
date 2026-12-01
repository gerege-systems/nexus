"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An active partner's open details (migration 00220), seen by being partners. What else they give is asked for
// and shared in the chat (features/profile-detail); the old contact switch is gone (2026-11-14).

import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";

import { useI18n } from "@/shared/i18n";
import { partnersApi, type Partner } from "./api";

export function ContactCard({ partner }: { partner: Partner }) {
  const { t, locale } = useI18n();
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
    </div>
  );
}
