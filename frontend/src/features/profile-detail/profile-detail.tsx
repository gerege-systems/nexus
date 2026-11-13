"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдээлэл ба хуваалцалт» (/account/profile-details), a person's or an organisation's: the
// details under one platform-wide code each, filled in once (migration 00205), how complete
// they are, and the requests for them from partners, either way. ?tab= and ?w= are a
// notification's.

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { IdCard } from "lucide-react";

import { Alert, Button, Skeleton, Tabs, TabsList, TabsTrigger } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { ScreenTitle } from "@/shell/page-header";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { detailsApi, type Entry, type Field, type Share, type Value } from "./api";
import { ChildLinks } from "./child-links";
import { DetailsForm } from "./details-form";
import { Shares } from "./shares";

type Tab = "details" | "requests" | "shared" | "received";
const TABS: Tab[] = ["details", "requests", "shared", "received"];

export function ProfileDetail() {
  const { t } = useI18n();
  const { me, isAdmin } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  // At home the person, in an organisation its administrators (registry.manages_profile).
  const owns = home || isAdmin;
  const search = useSearchParams();
  const wanted = search.get("w") ?? "";
  const { switchTo, switching } = useTenants(false);
  const asked = search.get("tab") as Tab;
  const [chosen, setTab] = useState<Tab>(TABS.includes(asked) ? asked : "details");
  // Somebody who reads only what partners shared has that tab alone (and access may still be loading).
  const tab: Tab = owns ? chosen : "received";
  const [failure, setFailure] = useState("");
  const onError = (error: unknown) => setFailure(describeError(error, t));

  const catalog = useResource(() => detailsApi.catalog(), { initial: null as { fields: Field[] } | null, onError });
  // Asked whoever reads: registry.my_profile answers nothing to somebody who does not manage the details.
  const mine = useResource(() => detailsApi.mine(), { initial: null as Value[] | null, onError });
  const entries = useResource(() => detailsApi.entries(), { initial: [] as Entry[], onError });
  const shares = useResource(() => detailsApi.shares(), { initial: [] as Share[], onError });

  const party = home ? "person" : "organisation";
  const fields = (catalog.data?.fields ?? []).filter((f) => f.party === party);
  const byCode = new Map((catalog.data?.fields ?? []).map((f) => [f.code, f]));
  const values = new Map((mine.data ?? []).map((v) => [v.code, v]));
  const filled = fields.filter((f) => values.get(f.code)?.value).length;
  const percent = fields.length ? Math.round((filled * 100) / fields.length) : 0;
  const incoming = shares.data.filter((s) => s.incoming);
  const lists: Record<Exclude<Tab, "details">, Share[]> = {
    requests: incoming.filter((s) => s.status === "pending"),
    shared: incoming.filter((s) => s.status !== "pending"),
    received: shares.data.filter((s) => !s.incoming),
  };
  const shown = TABS.filter((x) => owns || x === "received");

  return (
    <div className="flex flex-col gap-5">
      <ScreenTitle
        icon={<IdCard />}
        title={t("details.view.title")}
        subtitle={t(home ? "details.view.subtitle_person" : "details.view.subtitle_org")}
      />

      {wanted && me && wanted !== me.tenant_id ? (
        <Alert variant="info">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {t("details.view.elsewhere")}
            <Button size="sm" loading={switching} onClick={() => void switchTo(wanted, true)}>
              {t("partners.action.switch")}
            </Button>
          </div>
        </Alert>
      ) : null}
      {failure ? <Alert variant="danger">{failure}</Alert> : null}

      {owns ? (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-4">
          <div className="flex min-w-0 basis-full flex-col gap-1 sm:basis-auto sm:flex-1">
            <b className="text-sm text-foreground">{t("details.view.completeness", { filled, total: fields.length })}</b>
            <span className="text-xs text-subtle">{t("details.view.once")}</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("details.view.completeness_label")}
            className="h-2 flex-1 overflow-hidden rounded-full bg-background-muted sm:w-48 sm:flex-none"
          >
            <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
          <b className="w-10 text-end text-sm text-foreground">{percent}%</b>
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList variant="pills" aria-label={t("details.view.title")}>
          {shown.map((x) => (
            <TabsTrigger key={x} value={x}>
              {t(`details.tab.${x}`)}
              {x !== "details" && lists[x].length ? <span className="ms-1.5 text-xs text-subtle">{lists[x].length}</span> : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {catalog.data === null ? (
        <Skeleton className="h-64" />
      ) : tab === "details" ? (
        <DetailsForm
          fields={fields}
          values={values}
          entries={entries.data}
          canEdit={owns}
          onChanged={() => {
            void catalog.reload();
            void mine.reload();
            void entries.reload();
          }}
        />
      ) : (
        <Shares
          key={tab}
          shares={lists[tab]}
          fields={byCode}
          incoming={tab !== "received"}
          canAnswer={owns}
          onChanged={() => void shares.reload()}
        />
      )}
      {/* The other end of the «Дээд байгууллага» row above: an organisation's administrator answers its direct children. */}
      {catalog.data !== null && tab === "details" && !home && isAdmin ? <ChildLinks /> : null}
    </div>
  );
}
