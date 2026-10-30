"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Card, EmptyState, Select, SelectContent, SelectItem, SelectTrigger, Skeleton } from "@gerege-systems/ui";
import { Eye } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { CHANNELS } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi, type PersonLayout } from "@/features/miniapp/api/miniapp-console";
import { LayoutView } from "../layout-view";
import { describeMiniappError } from "../form";

/**
 * A version as a person on one device would see it: the module resolves it
 * against today's published apps, so a slug that names nothing live simply
 * is not there, and a section left empty is dropped — exactly as the
 * launcher would. Nobody is connected in a preview. What it shows is the
 * version as saved, never unsaved edits.
 */
export function LayoutPreview({ layoutId, revision, dirty }: { layoutId: string; revision: string; dirty: boolean }) {
  const { t } = useI18n();
  const [channel, setChannel] = useState<string>("web");
  const [data, setData] = useState<PersonLayout | null>(null);
  const [error, setError] = useState<unknown>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setData(null);
    setError(null);
    try {
      const answer = await miniappConsoleApi.previewLayout(layoutId, channel);
      if (id === request.current) setData(answer);
    } catch (err) {
      if (id === request.current) setError(err);
    }
    // revision: a save is a new preview.
  }, [layoutId, channel, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 text-sm font-semibold text-foreground">
          <Eye className="size-4 text-muted" aria-hidden />
          {t("miniapp.layout.preview")}
        </h2>
        <div className="w-36">
          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger size="sm" aria-label={t("miniapp.layout.preview_channel")} />
            <SelectContent>
              {CHANNELS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`miniapp.channel.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {dirty ? <Alert variant="info">{t("miniapp.layout.preview_saved_only")}</Alert> : null}
      {error ? (
        <Alert variant="danger">{describeMiniappError(error, t)}</Alert>
      ) : !data ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton className="h-6 w-40" />
          <Skeleton variant="card" className="h-28" />
        </div>
      ) : data.sections.length === 0 ? (
        <EmptyState
          className="py-8"
          icon={<Eye />}
          title={t("miniapp.layout.preview_empty")}
          description={t("miniapp.layout.preview_empty_body")}
        />
      ) : (
        <div className="rounded-xl border border-line bg-background p-4">
          <LayoutView sections={data.sections} />
        </div>
      )}
    </Card>
  );
}
