"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдээлэл хүсэх» (design А1): ask a partner for their profile details (migration 00205) instead of handing
// them a form — a bundle, the fields of it that are needed (the rest unticked), and what for. It reaches them
// as a card in the conversation (features/profile-detail/share-card), where they share or fill in each one.

import { useEffect, useState } from "react";
import { Check } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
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
  fields: string[];
}
interface Field {
  code: string;
  party: string;
  category: string;
  label_mn: string;
  label_en: string;
  /** Seen by being partners (an ID card's, an organisation's public address): never asked for (migration 00220). */
  open?: boolean;
}

/** A place's codes and its street line are asked for together, as one «Хаяг» (share-card draws them so). */
const PLACE = ["province", "district", "khoroo", "admin_code", "line"];
const placeOf = (code: string) => {
  const [side, what, part] = code.split(".");
  return what === "address" && PLACE.includes(part ?? "") ? `${side}.address` : "";
};

export function DetailsRequest({ partner, onClose, onSent }: { partner: Partner | null; onClose: () => void; onSent: () => void }) {
  const { t, locale } = useI18n();
  const catalog = useResource(() => request<{ bundles: Bundle[]; fields: Field[] }>("/profile-details/catalog"), {
    initial: { bundles: [] as Bundle[], fields: [] as Field[] },
  });
  // What this partner has already shared with this side (approved or partly): not asked again, said so on top.
  const given = useResource(
    () =>
      request<{ shares: { incoming: boolean; party_id: string; shared: string[]; status: string }[] | null }>(
        "/profile-details/shares",
      ).then(
        (r) => r.shares ?? [],
        () => [],
      ),
    { initial: [] as { incoming: boolean; party_id: string; shared: string[]; status: string }[] },
  );
  // Read again each time it opens: what was sent a moment ago counts.
  useEffect(() => {
    if (partner) void given.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [partner?.party_id]);
  // One request waits at a time (migration 00222): while the last one is unanswered, the next is not sent.
  const waiting = given.data.some((g) => !g.incoming && g.party_id === partner?.party_id && g.status === "pending");
  const have = new Set(
    given.data
      .filter((g) => !g.incoming && g.party_id === partner?.party_id && (g.status === "approved" || g.status === "pending"))
      .flatMap((g) => g.shared ?? []),
  );
  const side = partner?.kind === "personal" ? "person" : "organisation";
  const fields = new Map(catalog.data.fields.filter((f) => f.party === side).map((f) => [f.code, f]));
  const label = (f: { label_mn: string; label_en: string }) => (locale === "en" ? f.label_en : f.label_mn);
  const askable = (c: string) => !!fields.get(c) && !fields.get(c)!.open;
  const bundles = catalog.data.bundles.filter((b) => b.fields.some(askable));
  const [bundle, setBundle] = useState("contract");
  const picked = bundles.find((b) => b.code === bundle) ?? bundles[0];
  // The bundle's fields of the partner's kind, ticked, a place as one choice; then a person's work, unticked,
  // to add (design А1).
  const choices: { key: string; codes: string[]; label: string; extra?: boolean }[] = [];
  const add = (code: string, extra: boolean) => {
    const f = fields.get(code);
    if (!f || f.open) return;
    const place = placeOf(code);
    const had = choices.find((c) => c.key === (place || code));
    if (had) {
      if (place && !had.codes.includes(code)) had.codes.push(code);
      return;
    }
    choices.push({ key: place || code, codes: [code], label: place ? t("details.card.address") : label(f), extra });
  };
  for (const code of picked?.fields ?? []) if (!have.has(code)) add(code, false);
  for (const f of fields.values()) if (f.category === "work" && !have.has(f.code)) add(f.code, true);
  // Open details are never asked for: said so on top, as the design's note.
  const openNames = [
    ...new Set([...fields.values()].filter((f) => f.open).map((f) => (placeOf(f.code) ? t("details.card.address") : label(f)))),
  ];
  const already = [
    ...new Set([...have].filter((c) => fields.has(c)).map((c) => (placeOf(c) ? t("details.card.address") : label(fields.get(c)!)))),
  ];
  const [toggled, setToggled] = useState<string[]>([]);
  const isOn = (c: (typeof choices)[number]) => !c.extra !== toggled.includes(c.key);
  const wanted = choices.filter(isOn);
  const [purpose, setPurpose] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const send = async () => {
    if (!partner) return;
    setBusy(true);
    setFailure("");
    try {
      await request("/profile-details/shares", {
        method: "POST",
        body: JSON.stringify({ owner_id: partner.party_id, fields: wanted.flatMap((c) => c.codes), purpose: purpose.trim() }),
      });
      setPurpose("");
      setToggled([]);
      onSent();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  const group = "m-0 text-[12px] font-bold tracking-wide text-subtle uppercase";
  return (
    <Dialog open={partner !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("details.ask.title", { name: partner?.name ?? "" })}</DialogTitle>
          <p className="m-0 text-sm text-subtle">{t("details.ask.sub")}</p>
        </DialogHeader>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        {waiting ? <Alert variant="warning">{t("details.ask.waiting")}</Alert> : null}
        {openNames.length ? (
          <p className="m-0 flex gap-2 rounded-xl bg-background-muted p-3 text-[13px] text-foreground">
            <Check className="mt-0.5 size-4 flex-none text-success" aria-hidden />
            <span>
              <b>{t("details.ask.open")}:</b> {openNames.join(", ")}
            </span>
          </p>
        ) : null}
        {already.length ? (
          <p className="m-0 flex gap-2 rounded-xl bg-background-muted p-3 text-[13px] text-foreground">
            <Check className="mt-0.5 size-4 flex-none text-success" aria-hidden />
            <span>
              <b>{t("details.ask.already")}:</b> {already.join(", ")}
            </span>
          </p>
        ) : null}

        <p className={group}>{t("details.ask.bundle")}</p>
        <div role="radiogroup" aria-label={t("details.ask.bundle")} className="flex flex-col gap-2">
          {bundles.map((b) => {
            const on = b.code === picked?.code;
            const names = [
              ...new Set(b.fields.filter(askable).map((c) => (placeOf(c) ? t("details.card.address") : label(fields.get(c)!)))),
            ];
            return (
              <button
                key={b.code}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setBundle(b.code);
                  setToggled([]);
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-2 border-foreground bg-background-muted" : "border-line",
                )}
              >
                <span
                  className={cn("grid size-5 flex-none place-items-center rounded-full border-2", on ? "border-foreground" : "border-line")}
                >
                  {on ? <span className="size-2.5 rounded-full bg-foreground" /> : null}
                </span>
                <span className="min-w-0">
                  <b className="block text-[15px] text-foreground">{label(b)}</b>
                  <span className="block truncate text-[13px] text-subtle">{names.join(", ")}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <p className={group}>{t("details.ask.fields", { n: wanted.length })}</p>
          <span className="text-[13px] text-subtle">{t("details.ask.drop")}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {choices.map((c) => {
            const on = isOn(c);
            return (
              <button
                key={c.key}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => setToggled((d) => (d.includes(c.key) ? d.filter((k) => k !== c.key) : [...d, c.key]))}
                className={cn(
                  "flex min-w-0 items-start gap-2 rounded-xl border p-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-success-border bg-success-soft" : "border-dashed border-line",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-5 flex-none place-items-center rounded-md border-2",
                    on ? "border-success-solid bg-success-solid text-on-accent" : "border-line",
                  )}
                >
                  {on ? <Check className="size-3.5" aria-hidden /> : null}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-[14px] text-foreground">{c.label}</b>
                  <span className="block truncate font-mono text-[11px] text-subtle">{c.key}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className={group}>{t("details.ask.why")}</p>
        <Input aria-label={t("details.ask.why")} value={purpose} maxLength={300} onChange={(e) => setPurpose(e.target.value)} />
        {/* Who asks gives: approved, the asker's same kind of details are shared back (migration 00215). */}
        <p className="m-0 text-[13px] text-subtle">{t("details.reciprocal.ask")}</p>
        <Button disabled={waiting || purpose.trim().length < 3 || wanted.length === 0} loading={busy} onClick={() => void send()}>
          {t("details.ask.send", { n: wanted.length })}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
