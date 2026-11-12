"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The head of a profile page, a person's or an organisation's (as a Google Account's «Personal
// info» or a LinkedIn profile opens): who, whether e-ID vouches for them, how complete their
// details are, a few that matter most — all read from the profile details (migration 00205), the
// one store every form draws on — and the way to the rest.

import Link from "next/link";
import { BadgeCheck, ChevronRight } from "lucide-react";

import { Badge, Card } from "@gerege-systems/ui";
import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

/** The sections in the order the editor shows them (features/profile-detail/details-form). */
const ORDER = ["identity", "contact", "address", "representative", "signatories", "bank", "work", "emergency", "custom"];

interface Field {
  code: string;
  party: string;
  category: string;
  label_mn: string;
  label_en: string;
}
interface Value {
  code: string;
  value: string;
  verified: boolean;
}

export function ProfileOverview({
  party,
  name,
  highlights,
  owns,
}: {
  party: "person" | "organisation";
  name: string;
  /** The codes shown on the card, in order; "all" for every detail of the party (the ones made up only when filled in). */
  highlights: string[] | "all";
  /** Whether this viewer reads the details (a home's owner, an organisation's administrator). */
  owns: boolean;
}) {
  const { t, locale } = useI18n();
  const data = useResource(
    async () => {
      const [catalog, mine] = await Promise.all([
        request<{ fields: Field[] }>("/profile-details/catalog"),
        // Answered with nothing to somebody who does not manage the details (registry.my_profile).
        request<{ values: Value[] | null }>("/profile-details/mine"),
      ]);
      return { fields: catalog.fields.filter((f) => f.party === party), values: mine.values ?? [] };
    },
    { initial: null as { fields: Field[]; values: Value[] } | null },
  );
  const fields = data.data?.fields ?? [];
  const values = new Map((data.data?.values ?? []).map((v) => [v.code, v]));
  const filled = fields.filter((f) => values.get(f.code)?.value).length;
  const percent = fields.length ? Math.round((filled * 100) / fields.length) : 0;
  const verified = [...values.values()].some((v) => v.verified);
  const letters =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";

  return (
    <Card className="flex flex-col gap-4 rounded-3xl p-5">
      <div className="flex flex-wrap items-center gap-4">
        <span
          aria-hidden
          className={
            party === "organisation"
              ? "grid size-14 place-items-center rounded-2xl bg-accent-soft text-lg font-bold text-accent"
              : "grid size-14 place-items-center rounded-full bg-accent-soft text-lg font-bold text-accent"
          }
        >
          {letters}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <b className="truncate text-lg text-foreground">{name}</b>
          {verified ? (
            <Badge tone="success" className="self-start">
              <BadgeCheck aria-hidden className="size-3" />
              {t("details.verified_eid")}
            </Badge>
          ) : null}
        </div>
        {owns && data.data ? (
          <div className="flex w-56 flex-col gap-1.5">
            <span className="text-xs text-subtle">{t("details.view.completeness", { filled, total: fields.length })}</span>
            <div
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("details.view.completeness_label")}
              className="h-2 overflow-hidden rounded-full bg-background-muted"
            >
              <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
          </div>
        ) : null}
      </div>
      {owns && data.data ? (
        <dl className="m-0 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {(highlights === "all"
            ? fields
                .filter((f) => f.category !== "custom" || values.get(f.code)?.value)
                .sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category))
                .map((f) => f.code)
            : highlights
          ).map((code) => {
            const f = fields.find((x) => x.code === code);
            if (!f) return null;
            const v = values.get(code);
            return (
              <div key={code} className="flex min-w-0 justify-between gap-3 border-b border-line pb-2">
                <dt className="shrink-0 text-subtle">{locale === "en" ? f.label_en : f.label_mn}</dt>
                <dd className={v?.value ? "m-0 flex min-w-0 items-center gap-1 text-foreground" : "m-0 text-subtle"}>
                  <span className="truncate">{v?.value || t("details.empty")}</span>
                  {v?.verified ? <BadgeCheck aria-label={t("details.verified")} className="size-3.5 shrink-0 text-success" /> : null}
                </dd>
              </div>
            );
          })}
        </dl>
      ) : null}
      <Link
        href="/account/profile-details"
        className="flex items-center gap-1 self-start text-sm font-semibold text-accent hover:underline"
      >
        {t("details.summary.title")}
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </Card>
  );
}
