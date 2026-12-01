"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харьяа байгууллага»: the organisations that name this one as their parent (migration 00208). A
// claim waits here until an administrator confirms or declines it; a confirmed one can be removed.
// Only this organisation's own direct children are listed, and only for its administrator — the
// server refuses anybody else, and a refusal is shown as one, not as an empty list.

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { describeError, errorStatus } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { groupApi, type ChildLink } from "./api";

export function ChildLinks() {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState("");
  // Why the last load failed: a 403 is «not yours to manage», anything else is worth trying again.
  const [refused, setRefused] = useState(false);
  const links = useResource(() => groupApi.children(), {
    initial: [] as ChildLink[],
    onError: (error) => setRefused(errorStatus(error) === 403),
  });
  const denied = links.failed && refused;

  const act = async (id: string, run: () => Promise<void>) => {
    setBusy(id);
    setFailure("");
    try {
      await run();
      await links.reload();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy("");
    }
  };
  const confirmLink = (id: string) => void act(id, () => groupApi.confirm(id));
  const removeLink = (id: string) => void act(id, () => groupApi.remove(id));

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-1">
        <b className="text-sm text-foreground">{t("details.group.title")}</b>
        <span className="text-xs text-subtle">{t("details.group.subtitle")}</span>
      </div>
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      {links.loading && links.data.length === 0 ? (
        <Skeleton className="h-16" />
      ) : denied ? (
        <Alert variant="info">{t("details.group.no_permission")}</Alert>
      ) : links.failed ? (
        <Alert variant="danger">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {t("details.group.failed")}
            <Button size="sm" variant="secondary" onClick={() => void links.reload()}>
              {t("base.action.retry")}
            </Button>
          </div>
        </Alert>
      ) : links.data.length === 0 ? (
        <EmptyState title={t("details.group.empty")} />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {links.data.map((link) => (
            <li key={link.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-b-0">
              <b className="min-w-0 flex-1 text-sm text-foreground">{link.name}</b>
              <Badge tone={link.confirmed ? "success" : "warning"}>
                {t(link.confirmed ? "details.group.confirmed" : "details.status.pending")}
              </Badge>
              {link.confirmed ? (
                <Button size="sm" variant="secondary" loading={busy === link.id} onClick={() => removeLink(link.id)}>
                  {t("details.group.remove")}
                </Button>
              ) : (
                <>
                  <Button size="sm" loading={busy === link.id} onClick={() => confirmLink(link.id)}>
                    {t("details.group.confirm")}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busy === link.id} onClick={() => removeLink(link.id)}>
                    {t("details.action.decline")}
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
