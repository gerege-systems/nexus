"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Удирдлага» › «Үйлчилгээний хүртээл» (/org/settings/services): who each of the
// organisation's services is for — its staff (the default), its partners, or everyone
// (migration 00204). An administrator's, as its API is. `base` is the platform's own services
// («Суурь үйлчилгээ»), each row a feature of its own, set above the apps'.

import { useState, type ReactNode } from "react";
import { LayoutGrid } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { ScreenTitle } from "@/shell/page-header";
import { offeringsApi, type Audience } from "./offerings";

const AUDIENCES: Audience[] = ["staff", "partners", "public"];

export function ServiceAudience({ base }: { base?: ReactNode }) {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const data = useResource(
    async () => {
      const [menus, kinds, mine] = await Promise.all([api.getMenus(), api.getRequestKinds().catch(() => []), offeringsApi.mine()]);
      // The organisation's own apps' services and request kinds; the platform's own are not an app's to open.
      const services = [...menus.filter((m) => m.place === "services"), ...kinds]
        .filter((m) => m.app_id && m.app_id !== "nexus.platform")
        .map((m) => ({
          app_id: m.app_id!,
          menu_id: m.id,
          title: m.label,
          description: ("description" in m ? (m.description ?? "") : "") as string,
          app_name: m.app_name || "",
        }));
      const set = new Map(mine.map((s) => [`${s.app_id}/${s.menu_id}`, s.audience]));
      return services.map((s) => ({ ...s, audience: (set.get(`${s.app_id}/${s.menu_id}`) ?? "staff") as Audience }));
    },
    {
      initial: null as
        null | { app_id: string; menu_id: string; title: string; description: string; app_name: string; audience: Audience }[],
      onError: (e) => setFailure(describeError(e, t)),
    },
  );

  const choose = async (key: string, audience: Audience) => {
    const row = data.data?.find((s) => `${s.app_id}/${s.menu_id}` === key);
    if (!row) return;
    const before = row.audience;
    data.setData((rows) => rows?.map((s) => (s === row ? { ...s, audience } : s)) ?? rows);
    setFailure("");
    try {
      await offeringsApi.set({ app_id: row.app_id, menu_id: row.menu_id, audience, title: row.title, description: row.description });
    } catch (error) {
      data.setData((rows) => rows?.map((s) => (`${s.app_id}/${s.menu_id}` === key ? { ...s, audience: before } : s)) ?? rows);
      setFailure(describeError(error, t));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <ScreenTitle icon={<LayoutGrid />} title={t("offerings.settings.title")} subtitle={t("offerings.settings.subtitle")} />
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      {base ? (
        <>
          <h2 className="m-0 text-sm font-semibold text-foreground">{t("offerings.settings.base")}</h2>
          <Card padding="none" className="flex flex-col p-0">
            <ul className="m-0 flex list-none flex-col p-0">{base}</ul>
          </Card>
          <h2 className="m-0 text-sm font-semibold text-foreground">{t("offerings.settings.apps")}</h2>
        </>
      ) : null}
      <Card padding="none" className="flex flex-col p-0">
        {data.data === null ? (
          <Skeleton className="m-5 h-24" />
        ) : data.data.length === 0 ? (
          <p className="m-0 p-5 text-sm text-subtle">{t("offerings.settings.none")}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {data.data.map((s) => {
              const key = `${s.app_id}/${s.menu_id}`;
              return (
                <li key={key} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="text-sm text-foreground">{s.title}</b>
                    <span className="truncate text-xs text-subtle">{[s.app_name, s.description].filter(Boolean).join(" · ")}</span>
                  </div>
                  <Select value={s.audience} onValueChange={(v) => void choose(key, v as Audience)}>
                    <SelectTrigger className="w-48" aria-label={`${s.title}: ${t("offerings.settings.who")}`} />
                    <SelectContent>
                      {AUDIENCES.map((a) => (
                        <SelectItem key={a} value={a}>
                          {t(`offerings.audience.${a}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="m-0 text-xs text-subtle">{t("offerings.settings.hint")}</p>
    </div>
  );
}
