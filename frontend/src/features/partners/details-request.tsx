"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдээлэл хүсэх»: ask a partner for a bundle of their profile details (migration 00205) instead of
// handing them a form — what for, why, and for how long. They see exactly which fields and decide.

import { useState } from "react";

import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  RadioGroup,
  RadioItem,
} from "@gerege-systems/ui";
import { request } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import type { Partner } from "./api";

interface Bundle {
  code: string;
  label_mn: string;
  label_en: string;
  description_mn: string;
  description_en: string;
}

export function DetailsRequest({ partner, onClose, onSent }: { partner: Partner | null; onClose: () => void; onSent: () => void }) {
  const { t, locale } = useI18n();
  const catalog = useResource(
    () =>
      request<{ bundles: Bundle[]; fields: { code: string; party: string; category: string; label_mn: string }[] }>(
        "/profile-details/catalog",
      ),
    { initial: { bundles: [] as Bundle[], fields: [] } },
  );
  const bundles = { data: catalog.data.bundles };
  // Custom fields of the partner's side (named by whoever needed them first), asked for beside the bundle.
  const [find, setFind] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const side = partner?.kind === "personal" ? "person" : "organisation";
  const needle = find.trim().toLowerCase();
  const custom = catalog.data.fields
    .filter((f) => f.category === "custom" && f.party === side && needle && f.label_mn.toLowerCase().includes(needle))
    .slice(0, 8);
  const [bundle, setBundle] = useState("contract");
  const [purpose, setPurpose] = useState("");
  const [days, setDays] = useState("90");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const send = async () => {
    if (!partner) return;
    setBusy(true);
    setFailure("");
    try {
      await request("/profile-details/shares", {
        method: "POST",
        body: JSON.stringify({ owner_id: partner.party_id, bundle, fields: extra, purpose: purpose.trim(), days: Number(days) || 90 }),
      });
      setPurpose("");
      onSent();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={partner !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>
            {t("details.action.ask")} — {partner?.name}
          </DialogTitle>
        </DialogHeader>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        <span className="text-sm font-medium text-foreground">{t("details.field.bundle")}</span>
        <RadioGroup value={bundle} onValueChange={setBundle} aria-label={t("details.field.bundle")}>
          {bundles.data.map((b) => (
            <RadioItem
              key={b.code}
              value={b.code}
              label={locale === "en" ? b.label_en : b.label_mn}
              description={locale === "en" ? b.description_en : b.description_mn}
            />
          ))}
        </RadioGroup>
        <Input label={t("details.custom.pick")} value={find} onChange={(e) => setFind(e.target.value)} />
        {custom.map((f) => (
          <Checkbox
            key={f.code}
            label={f.label_mn}
            checked={extra.includes(f.code)}
            onCheckedChange={(on) => setExtra((x) => (on ? [...x, f.code] : x.filter((c) => c !== f.code)))}
          />
        ))}
        <Input label={t("details.field.purpose")} value={purpose} maxLength={300} onChange={(e) => setPurpose(e.target.value)} />
        <Input label={t("details.field.days")} type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
        {/* Who asks gives: approved, the asker's same kind of details are shared back (migration 00215). */}
        <p className="m-0 text-sm text-subtle">{t("details.reciprocal.ask")}</p>
        <Button disabled={purpose.trim().length < 3} loading={busy} onClick={() => void send()}>
          {t("details.action.send")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
