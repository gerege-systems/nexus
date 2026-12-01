"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Бусад байгууллагын үйлчилгээ» on «Үйлчилгээ»: what other organisations have opened to this
// workspace — to everyone, or to their partners (migration 00204). Used by sending a request,
// which lands in the provider's «Ирсэн хүсэлт» and this workspace's «Илгээсэн хүсэлт».

import { useId, useState } from "react";
import { Building2, Send } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { offeringsApi, type Offered } from "./offerings";

export function OfferedServices({ needle }: { needle: string }) {
  const { t } = useI18n();
  const id = useId();
  const offered = useResource(() => offeringsApi.offered(), { initial: [] as Offered[] });
  const [asking, setAsking] = useState<Offered | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");

  const shown = offered.data.filter((s) => !needle || `${s.title} ${s.description} ${s.tenant_name}`.toLowerCase().includes(needle));
  if (!shown.length && !notice) return null;
  const providers = [...new Set(shown.map((s) => s.tenant_name))];

  const send = async () => {
    if (!asking) return;
    setBusy(true);
    setFailure("");
    try {
      await offeringsApi.ask(asking, note.trim());
      setAsking(null);
      setNote("");
      setNotice(t("offerings.message.sent"));
    } catch (error) {
      setFailure(error instanceof ApiError && error.status === 404 ? t("offerings.error.gone") : describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
        <Building2 aria-hidden className="size-4 text-subtle" />
        {t("offerings.view.title")}
        <span className="text-xs font-medium text-subtle">{shown.length}</span>
      </h2>
      {notice ? <Alert variant="success">{notice}</Alert> : null}
      {providers.map((provider) => (
        <div key={provider} className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-subtle">{provider}</span>
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {shown
              .filter((s) => s.tenant_name === provider)
              .map((s) => (
                <li
                  key={`${s.tenant_id}/${s.app_id}/${s.menu_id}`}
                  className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <b className="text-sm text-foreground">{s.title}</b>
                    <Badge tone={s.audience === "partners" ? "accent" : "neutral"}>{t(`offerings.audience.${s.audience}`)}</Badge>
                  </div>
                  {s.description ? <p className="m-0 text-[13px] text-subtle">{s.description}</p> : null}
                  <Button size="sm" variant="secondary" className="self-start" onClick={() => setAsking(s)}>
                    <Send aria-hidden className="size-4" />
                    {t("offerings.action.ask")}
                  </Button>
                </li>
              ))}
          </ul>
        </div>
      ))}

      <Dialog open={asking !== null} onOpenChange={(next) => !next && setAsking(null)}>
        <DialogContent {...keepTypedInput()}>
          <DialogHeader>
            <DialogTitle>{asking?.title}</DialogTitle>
          </DialogHeader>
          <p className="m-0 text-sm text-subtle">{asking?.tenant_name}</p>
          {failure ? <Alert variant="danger">{failure}</Alert> : null}
          <Field>
            <FieldLabel htmlFor={`${id}-note`}>{t("offerings.field.note")}</FieldLabel>
            <Textarea id={`${id}-note`} value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} autoFocus />
          </Field>
          <Button loading={busy} onClick={() => void send()}>
            {t("offerings.action.send")}
          </Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
