"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The requests for details, either way. Asked of this workspace: what exactly, by whom and why,
// approved or declined; once shared, revoked at will and every read listed (Estonia's Data
// Tracker). Asked by it: where each stands, and what was shared, read as it is now.

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, type Field, type Share, type Value } from "./api";

const TONE: Record<Share["status"], "warning" | "success" | "neutral" | "danger"> = {
  pending: "warning",
  approved: "success",
  declined: "danger",
  revoked: "neutral",
  expired: "neutral",
};

export function Shares({
  shares,
  fields,
  incoming,
  canAnswer,
  onChanged,
}: {
  shares: Share[];
  fields: Map<string, Field>;
  incoming: boolean;
  canAnswer: boolean;
  onChanged: () => void;
}) {
  const { t, locale } = useI18n();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState<{ share: Share; values?: Value[]; log?: { reader: string; fields: number; at: string }[] } | null>(null);
  const label = (code: string) => {
    const f = fields.get(code);
    return f ? labelOf(f, locale) : code;
  };

  const act = async (id: string, run: () => Promise<void>) => {
    setBusy(id);
    setFailure("");
    try {
      await run();
      onChanged();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy("");
    }
  };

  if (!shares.length) return <EmptyState title={t(incoming ? "details.empty.incoming" : "details.empty.outgoing")} />;

  return (
    <div className="flex flex-col gap-3">
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      {shares.map((s) => (
        <Card key={s.id} padding="none" className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-sm text-foreground">{s.party_name}</b>
            <Badge tone={TONE[s.status]}>{t(`details.status.${s.status}`)}</Badge>
            {s.bundle ? <Badge variant="outline">{t(`details.bundle.${s.bundle}`)}</Badge> : null}
            <span className="ms-auto text-xs text-subtle">{formatMoment(s.created_at)}</span>
          </div>
          <p className="m-0 text-sm text-foreground">
            <span className="text-subtle">{t("details.field.purpose")}: </span>
            {s.purpose}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {s.fields.map((code) => (
              <Badge key={code} tone="neutral">
                {label(code)}
              </Badge>
            ))}
          </div>
          <span className="text-xs text-subtle">
            {t("details.until", { date: formatMoment(s.expires_at) })}
            {s.status === "approved" ? ` · ${t("details.reads", { n: s.reads })}` : ""}
          </span>
          {incoming && s.status === "pending" ? <p className="m-0 text-sm text-subtle">{t("details.reciprocal.answer")}</p> : null}
          <div className="flex flex-wrap gap-2">
            {incoming && canAnswer && s.status === "pending" ? (
              <>
                <Button size="sm" loading={busy === s.id} onClick={() => void act(s.id, () => detailsApi.approve(s.id))}>
                  {t("details.action.approve")}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void act(s.id, () => detailsApi.decline(s.id))}>
                  {t("details.action.decline")}
                </Button>
              </>
            ) : null}
            {incoming && canAnswer && s.status === "approved" ? (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void detailsApi.log(s.id).then(
                      (log) => setOpen({ share: s, log }),
                      (error) => setFailure(describeError(error, t)),
                    )
                  }
                >
                  {t("details.action.log")}
                </Button>
                <Button size="sm" variant="secondary" loading={busy === s.id} onClick={() => void act(s.id, () => detailsApi.end(s.id))}>
                  {t("details.action.revoke")}
                </Button>
              </>
            ) : null}
            {!incoming && s.status === "approved" ? (
              <Button
                size="sm"
                onClick={() =>
                  void detailsApi.shared(s.id).then(
                    (values) => setOpen({ share: s, values }),
                    (error) => setFailure(describeError(error, t)),
                  )
                }
              >
                {t("details.action.view")}
              </Button>
            ) : null}
            {!incoming && s.status === "pending" ? (
              <Button size="sm" variant="secondary" loading={busy === s.id} onClick={() => void act(s.id, () => detailsApi.end(s.id))}>
                {t("details.action.withdraw")}
              </Button>
            ) : null}
          </div>
        </Card>
      ))}

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{open?.share.party_name}</DialogTitle>
          </DialogHeader>
          {open?.values ? (
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {open.values.map((v) => (
                <div key={v.code} className="contents">
                  <dt className="font-bold text-foreground">{label(v.code)}</dt>
                  <dd className="m-0 text-foreground">
                    {v.value}
                    {v.verified ? <span className="ms-1 text-xs text-success">✓</span> : null}
                  </dd>
                </div>
              ))}
              {open.values.length === 0 ? <p className="col-span-2 m-0 text-subtle">{t("details.nothing_filled")}</p> : null}
            </dl>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
              {(open?.log ?? []).map((e, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{e.reader || t("details.someone")}</span>
                  <span className="text-subtle">
                    {formatMoment(e.at)} · {t("details.fields_n", { n: e.fields })}
                  </span>
                </li>
              ))}
              {open?.log?.length === 0 ? <li className="text-subtle">{t("details.no_reads")}</li> : null}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
