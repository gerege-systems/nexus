"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's or an organisation's details, under one platform-wide code each, filled in once (migration
// 00205): «Миний мэдээлэл» (portals/me/home/profile-screen) and «Байгууллагын мэдээлэл»
// (portals/org/organisation/organisation-profile) draw them, how complete they are, edited in place.
// The requests for them from partners, either way, are rows of «Харилцагчид» › «Хүсэлт» (useShareRequests).

import { useState, type ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useLive } from "@/shared/live";
import { requestState, type RequestRow } from "@/shared/request-table";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import { detailsApi, type Entry, type Field, type Share, type Value } from "./api";
import { ChildLinks } from "./child-links";
import { DetailsForm } from "./details-form";
import { Shares } from "./shares";

/** The details: how complete, then every one, edited beside the list by whoever owns them. `head` is the screen's title, drawn left of how complete. */
export function ProfileDetails({ head }: { head?: ReactNode }) {
  const { t } = useI18n();
  const { me, isAdmin } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  // At home the person, in an organisation its administrators (registry.manages_profile).
  const owns = home || isAdmin;
  const [failure, setFailure] = useState("");
  const onError = (error: unknown) => setFailure(describeError(error, t));

  const catalog = useResource(() => detailsApi.catalog(), { initial: null as { fields: Field[] } | null, onError });
  const mine = useResource(() => detailsApi.mine(), { initial: null as Value[] | null, onError });
  const entries = useResource(() => detailsApi.entries(), { initial: [] as Entry[], onError });
  const shares = useResource(() => detailsApi.shares().catch(() => [] as Share[]), { initial: [] as Share[] });

  const party = home ? "person" : "organisation";
  // The Gerege ID is the account's own number, not a detail anyone fills in or asks for: not listed (as docarys-mn).
  const fields = (catalog.data?.fields ?? []).filter((f) => f.party === party && f.code !== "person.ge_id");
  const values = new Map((mine.data ?? []).map((v) => [v.code, v]));
  const filled = fields.filter((f) => values.get(f.code)?.value).length;
  const percent = fields.length ? Math.round((filled * 100) / fields.length) : 0;

  return (
    <div className="flex flex-col gap-5">
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">{head}</div>
        {owns ? (
          <div className="flex w-full flex-col gap-1.5 sm:w-72">
            <span className="flex items-baseline justify-between gap-2 text-xs">
              <b className="whitespace-nowrap text-foreground">{t("details.view.completeness", { filled, total: fields.length })}</b>
              <span className="font-semibold text-subtle">{percent}%</span>
            </span>
            <div
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("details.view.completeness_label")}
              className="h-1.5 overflow-hidden rounded-full bg-background-muted"
            >
              <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
          </div>
        ) : null}
      </div>
      {catalog.data === null ? (
        <Skeleton className="h-64" />
      ) : (
        <DetailsForm
          fields={fields}
          values={values}
          entries={entries.data}
          shares={shares.data}
          canEdit={owns}
          onChanged={() => {
            void catalog.reload();
            void mine.reload();
            void entries.reload();
            void shares.reload();
          }}
        />
      )}
      {/* The other end of the «Дээд байгууллага» row above: an organisation's administrator answers its direct children. */}
      {catalog.data !== null && !home && isAdmin ? <ChildLinks /> : null}
    </div>
  );
}

const STATE: Record<Share["status"], string> = {
  pending: "PENDING",
  approved: "ACCEPTED",
  declined: "DECLINED",
  revoked: "CANCELLED",
  expired: "CANCELLED",
};

/**
 * The requests for details, as «Хүсэлт»'s rows: asked of this workspace (approved or declined, once
 * shared revoked, every read listed) or asked by it (where it stands, what was shared). The share's own
 * card (./shares) is the row's page.
 */
export function useShareRequests(): (RequestRow & { sent: boolean })[] {
  const { t } = useI18n();
  const { me, isAdmin } = useAccess();
  const owns = isHome({ kind: me?.workspace_kind }) || isAdmin;
  const shares = useResource(() => detailsApi.shares().catch(() => [] as Share[]), { initial: [] as Share[] });
  useLive(["partners"], () => void shares.reload());
  const catalog = useResource(() => detailsApi.catalog().catch(() => null), { initial: null as { fields: Field[] } | null });
  const fields = new Map((catalog.data?.fields ?? []).map((f) => [f.code, f]));
  return shares.data.map((s) => ({
    key: `share:${s.id}`,
    sent: !s.incoming,
    at: s.created_at,
    title: t("details.view.request"),
    detail: s.purpose,
    party: s.party_name,
    // The platform's own: the row names no app; the card lists what was asked.
    app: t("web.services.platform"),
    ...requestState(STATE[s.status], t),
    // Read in that partner's conversation, where it is a card (./share-card).
    partner: async () => s.party_id,
    party_id: s.party_id,
    panel: <Shares shares={[s]} fields={fields} incoming={s.incoming} canAnswer={owns} onChanged={() => void shares.reload()} />,
  }));
}
