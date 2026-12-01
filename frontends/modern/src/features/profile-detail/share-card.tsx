"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A request for details as a card in the partner's conversation (designs А2–А5), at its moment among the
// messages. The owner's side: a tile a field — what their details have is shared with a press, what is
// missing is filled in right in the card and shared with the same press; all shared, the request is approved.
// The asker's side: each tile waits until it is shared, then shows its value (read through the logged
// share, backend profiledetail). Read again on the live stream, never on a timer.

import { useContext, useEffect, useId, useState } from "react";
import { Check, ListChecks, Lock, Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field as FormField, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { describeError } from "@/shared/api/error";
import { AdminUnitPicker, type Place } from "@/shared/admin-units";
import { formatMoment, formatTime } from "@/shared/datetime";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useLive } from "@/shared/live";
import { ShareFoot, type ThreadCard } from "@/shared/messages-shell";
import { useAccess } from "@/shell/access";
import { withOrgId } from "@/shared/org-path";
import { isHome } from "@/shell/workspace-kind.mjs";
import { detailsApi, labelOf, ORG_RECORD, type Field, type Share, type Value } from "./api";
import { placeCodes } from "./address-row";

const INPUT: Partial<Record<Field["kind"], string>> = { date: "date", email: "email", phone: "tel", number: "number", url: "url" };
/** Proven by a code, or vouched for by e-ID: filled in on the details page, not in a card. */
const ELSEWHERE = ["person.phone", "person.email", "org.email"];

/** One tile: a field, or a place's codes and its street line as one «Хаяг» (design А4). */
interface Tile {
  key: string;
  codes: string[];
  label: string;
  field?: Field;
}

function tilesOf(share: Share, fields: Map<string, Field>, locale: string, address: string): Tile[] {
  const out: Tile[] = [];
  for (const code of share.fields) {
    const side = code.startsWith("org.") ? "org" : "person";
    const place = [...Object.values(placeCodes(side)), `${side}.address.line`];
    if (place.includes(code)) {
      const key = `${side}.address`;
      const had = out.find((x) => x.key === key);
      if (had) had.codes.push(code);
      else out.push({ key, codes: [code], label: address });
      continue;
    }
    const f = fields.get(code);
    out.push({ key: code, codes: [code], label: f ? labelOf(f, locale) : code, field: f });
  }
  return out;
}

/** The core's cards with this partner (`party`, their workspace): every request for details either way. */
export function useShareCards(party: string | undefined): ThreadCard[] {
  const { t, locale } = useI18n();
  const foot = useContext(ShareFoot);
  const shares = useResource(() => detailsApi.shares().catch(() => [] as Share[]), { initial: [] as Share[] });
  const catalog = useResource(() => detailsApi.catalog().catch(() => null), { initial: null as { fields: Field[] } | null });
  const mine = useResource(() => detailsApi.mine().catch(() => [] as Value[]), { initial: [] as Value[] });
  useLive(["partners"], () => void shares.reload());
  if (!party) return [];
  const fields = new Map((catalog.data?.fields ?? []).map((f) => [f.code, f]));
  const values = new Map(mine.data.map((v) => [v.code, v.value]));
  const mineOnes = shares.data.filter((s) => s.party_id === party && (s.status === "pending" || s.status === "approved"));
  const cards: ThreadCard[] = mineOnes.map((s) => ({
    key: `share:${s.id}`,
    at: s.created_at,
    node: (
      <ShareCard
        key={`${s.id}:${locale}`}
        share={s}
        fields={fields}
        mine={values}
        onChanged={() => {
          void mine.reload();
          void shares.reload();
        }}
      />
    ),
  }));
  // All of it shared: a line in the chat at that moment (an app may add to it, ShareFoot's `chip`).
  for (const s of mineOnes) {
    // One line for the two: what was shared back comes with what was asked.
    if (s.status !== "approved" || !s.decided_at || s.reciprocal) continue;
    const n = tilesOf(s, fields, locale, "").length;
    const chip = foot?.({ party_id: s.party_id, codes: s.fields, done: true, mine: !s.incoming })?.chip;
    const line = s.incoming ? t("details.card.line_mine", { n }) : t("details.card.line_theirs", { name: s.party_name, n });
    cards.push({
      key: `shared:${s.id}`,
      at: s.decided_at,
      node: (
        <span className="self-center rounded-full bg-background-muted px-3 py-1 text-[12px] font-bold text-subtle">
          {chip ? `${line} · ${chip}` : line}
        </span>
      ),
    });
  }
  return cards;
}

function ShareCard({
  share: s,
  fields,
  mine,
  onChanged,
}: {
  share: Share;
  fields: Map<string, Field>;
  mine: Map<string, string>;
  onChanged: () => void;
}) {
  const { t, locale } = useI18n();
  const { me, isAdmin } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const owner = s.incoming;
  const canAnswer = owner && (home || isAdmin) && s.status === "pending";
  const tiles = tilesOf(s, fields, locale, t("details.card.address"));
  const shared = new Set(s.shared);
  const isShared = (x: Tile) => x.codes.every((c) => shared.has(c));
  const all = s.status === "approved";
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState("");
  const [reminded, setReminded] = useState(false);
  // Every read of what was shared, for its owner (Estonia's Data Tracker), opened under the card.
  const [log, setLog] = useState<{ reader: string; fields: number; at: string }[] | null>(null);
  const mayEnd = owner ? (home || isAdmin) && all : s.status === "pending" && !s.reciprocal;

  // The asker reads what was shared once it changes (each read is logged for the owner).
  const [theirs, setTheirs] = useState<Map<string, string> | null>(null);
  const sharedKey = s.shared.join(",");
  useEffect(() => {
    if (owner || !sharedKey) return;
    detailsApi.shared(s.id).then(
      (rows) => setTheirs(new Map(rows.map((v) => [v.code, v.value]))),
      () => undefined,
    );
  }, [owner, s.id, sharedKey]);

  const valueOf = (x: Tile) => {
    const from = owner ? mine : (theirs ?? new Map<string, string>());
    return x.codes
      .filter((c) => !c.endsWith(".admin_code"))
      .map((c) => from.get(c) ?? "")
      .filter(Boolean)
      .join(", ");
  };

  // The owner's tile is complete when every code of it has a value: nothing empty is shared, nor counted.
  const complete = (x: Tile) => x.codes.every((c) => (mine.get(c) ?? "").trim() !== "");
  const done = all ? tiles.length : owner ? tiles.filter(complete).length : tiles.filter(isShared).length;
  const ready = owner && done === tiles.length;

  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    setFailure("");
    try {
      await work();
      setEditing("");
      onChanged();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy("");
    }
  };

  const slot = useContext(ShareFoot)?.({ party_id: s.party_id, codes: s.fields, done: all, mine: !owner });
  // Whose move it was, on its side: a request is the asker's; one given back, the giver's.
  const theirMove = s.reciprocal ? !owner : owner;
  const tone = all ? "border-success-border" : owner ? "border-foreground/70" : "border-warning-border";
  const profile = home ? "/account/profile" : withOrgId(me?.tenant_slug, "/org/settings/general");

  return (
    <div className={cn("flex max-w-[360px] flex-col gap-1", theirMove ? "self-start" : "self-end")}>
      <div className={cn("flex flex-col gap-3 rounded-2xl border bg-surface p-3", tone)}>
        <div className="flex items-start gap-2.5">
          <span
            className={cn(
              "grid size-9 flex-none place-items-center rounded-lg",
              all ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
            )}
          >
            <ListChecks className="size-[18px]" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[15px] leading-tight text-foreground">
              {s.reciprocal
                ? owner
                  ? t("details.card.gave_back")
                  : t("details.card.given_back", { name: s.party_name })
                : owner
                  ? t("details.card.asked_by", { name: s.party_name })
                  : t("details.card.asked")}
            </b>
            <span className="block truncate text-[13px] text-subtle">{s.purpose}</span>
          </div>
          <span
            className={cn(
              "flex-none rounded-full px-2 py-0.5 text-[13px] font-bold",
              all ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
            )}
          >
            {all ? "✓ " : ""}
            {done} / {tiles.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {tiles.map((x) => {
            const value = valueOf(x);
            const on = isShared(x);
            if (editing === x.key)
              return (
                <Editor
                  key={x.key}
                  tile={x}
                  mine={mine}
                  busy={busy === x.key}
                  onCancel={() => setEditing("")}
                  onSave={(set) =>
                    void run(x.key, async () => {
                      for (const [code, v] of set) if (v !== (mine.get(code) ?? "")) await detailsApi.set(code, v);
                    })
                  }
                />
              );
            const editable =
              canAnswer && !!x.codes.length && !ELSEWHERE.includes(x.key) && (!x.field || x.field.source === "self" || x.key in ORG_RECORD);
            // Owner: filled in (pressed, changed) or missing (filled in here, or on the details page); all of it
            // approved at once (the footer). Shared but never filled in (an old one given back): said so, not ticked.
            const state =
              on || (all && owner)
                ? value || (!owner && !theirs)
                  ? "on"
                  : "blank"
                : owner
                  ? complete(x)
                    ? "has"
                    : "missing"
                  : "waiting";
            const press = canAnswer && editable ? () => setEditing(x.key) : undefined;
            const body = (
              <>
                <span className="flex items-center gap-1 text-[14px] font-bold">
                  {state === "on" ? (
                    <Check className="size-4" aria-hidden />
                  ) : state === "missing" ? (
                    <Plus className="size-4" aria-hidden />
                  ) : null}
                  {x.label}
                </span>
                <span className={cn("truncate text-[13px]", state === "missing" ? "font-semibold text-warning" : "font-semibold")}>
                  {state === "on" || state === "has"
                    ? value || "…"
                    : state === "blank"
                      ? t("details.empty")
                      : state === "waiting"
                        ? t("details.card.waiting")
                        : editable
                          ? t("details.card.fill")
                          : t("details.card.in_profile")}
                </span>
                <span className="truncate font-mono text-[11px] text-subtle">{x.key}</span>
              </>
            );
            const cls = cn(
              "flex min-w-0 flex-col gap-0.5 rounded-xl border p-2.5 text-start text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
              state === "on" && "border-success-border bg-success-soft text-success",
              state === "has" && "border-foreground/70",
              state === "missing" && "border-dashed border-warning-border",
              (state === "waiting" || state === "blank") && "border-dashed border-line bg-background-muted",
              busy === x.key && "opacity-60",
            );
            if (press)
              return (
                <button key={x.key} type="button" className={cls} disabled={!!busy} onClick={press}>
                  {body}
                </button>
              );
            if (canAnswer && state === "missing")
              return (
                <Link key={x.key} href={`${profile}?edit=${encodeURIComponent(x.codes[0]!)}`} className={cls}>
                  {body}
                </Link>
              );
            return (
              <div key={x.key} className={cls}>
                {body}
              </div>
            );
          })}
        </div>

        {failure ? <span className="text-[13px] text-danger">{failure}</span> : null}
        {s.reciprocal ? null : all ? (
          owner ? (
            <div className="flex items-center gap-3">
              <span className="flex-1 text-[13px] font-semibold text-success">{t("details.card.saved")}</span>
              <Button size="sm" variant="outline" asChild>
                <Link href={profile}>{t("details.action.edit")}</Link>
              </Button>
            </div>
          ) : slot?.note || slot?.action ? (
            <div className="flex items-center gap-3">
              <span className="flex-1 text-[13px] font-bold text-success">{slot.note}</span>
              {slot.action}
            </div>
          ) : null
        ) : owner ? (
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 size-3.5 flex-none text-subtle" aria-hidden />
            <span className="flex-1 text-[13px] text-subtle">{t("details.card.note_owner", { name: s.party_name })}</span>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="flex-1 text-[13px] text-subtle">{t("details.card.note_asker", { name: s.party_name })}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={reminded || !!busy}
              onClick={() => void run("remind", () => detailsApi.remind(s.id).then(() => setReminded(true)))}
            >
              {t(reminded ? "details.card.reminded" : "details.card.remind")}
            </Button>
          </div>
        )}
        {/* Approved only once everything asked is filled in (the server holds it too). */}
        {canAnswer && !s.reciprocal ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="flex-1"
              disabled={!ready || !!busy}
              loading={busy === "approve"}
              onClick={() => void run("approve", () => detailsApi.approve(s.id))}
            >
              {t("details.action.approve")}
            </Button>
            <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void run("decline", () => detailsApi.decline(s.id))}>
              {t("details.action.decline")}
            </Button>
          </div>
        ) : null}
        {/* The owner's: who read it, and taking it back; the asker's while it waits: withdrawing it. */}
        {mayEnd ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2 text-[13px] font-semibold">
            {owner ? (
              <button
                type="button"
                className="text-accent"
                onClick={() =>
                  log ? setLog(null) : void detailsApi.log(s.id).then(setLog, (error) => setFailure(describeError(error, t)))
                }
              >
                {t("details.action.log")} · {s.reads}
              </button>
            ) : null}
            <button type="button" className="text-danger" disabled={!!busy} onClick={() => void run("end", () => detailsApi.end(s.id))}>
              {t(owner ? "details.action.revoke" : "details.action.withdraw")}
            </button>
          </div>
        ) : null}
        {log ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px]">
            {log.map((e, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="truncate">{e.reader || t("details.someone")}</span>
                <span className="flex-none text-subtle">
                  {formatMoment(e.at)} · {t("details.fields_n", { n: e.fields })}
                </span>
              </li>
            ))}
            {log.length === 0 ? <li className="text-subtle">{t("details.no_reads")}</li> : null}
          </ul>
        ) : null}
      </div>
      <span className={cn("text-[12px] text-subtle", theirMove ? "" : "text-end")}>
        {theirMove ? s.party_name : t("details.card.you")} · {formatTime(s.created_at)}
      </span>
    </div>
  );
}

/** A missing tile opened in the card (А4): its field, or a place's aimag, soum and bag. */
function Editor({
  tile,
  mine,
  busy,
  onCancel,
  onSave,
}: {
  tile: Tile;
  mine: Map<string, string>;
  busy: boolean;
  onCancel: () => void;
  onSave: (set: [string, string][]) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const side = tile.key.startsWith("org.") ? "org" : "person";
  const codes = placeCodes(side);
  const place = !tile.field;
  const [where, setWhere] = useState<Place>({
    province: mine.get(codes.province) ?? "",
    district: mine.get(codes.district) ?? "",
    khoroo: mine.get(codes.khoroo) ?? "",
    code: mine.get(codes.code) ?? "",
  });
  const lineCode = `${side}.address.line`;
  const asksLine = tile.codes.includes(lineCode);
  const [line, setLine] = useState(mine.get(lineCode) ?? "");
  const [draft, setDraft] = useState(mine.get(tile.key) ?? "");
  const f = tile.field;
  // Saved whole: a place to its bag (and street when asked), so the tile is complete.
  const ready = place ? !!(where.province && where.district && where.khoroo && (!asksLine || line.trim())) : !!draft.trim();

  return (
    <form
      className="col-span-2 flex flex-col gap-3 rounded-xl border-2 border-foreground p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave(
          place
            ? [
                [codes.province, where.province],
                [codes.district, where.district],
                [codes.khoroo, where.khoroo],
                [codes.code, where.code],
                ...(asksLine ? ([[lineCode, line.trim()]] as [string, string][]) : []),
              ]
            : [[tile.key, draft.trim()]],
        );
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <b className="text-[15px] text-foreground">{tile.label}</b>
        <span className="font-mono text-[11px] text-subtle">{tile.key}</span>
      </div>
      {place ? (
        <>
          <AdminUnitPicker value={where} onChange={setWhere} />
          {asksLine ? (
            <FormField>
              <FieldLabel htmlFor={`${id}-line`}>{t("details.card.line")}</FieldLabel>
              <Input id={`${id}-line`} value={line} maxLength={1000} onChange={(e) => setLine(e.target.value)} />
            </FormField>
          ) : null}
        </>
      ) : f?.kind === "select" ? (
        <Combobox
          aria-label={tile.label}
          value={draft || null}
          onChange={(v) => setDraft(v ?? draft)}
          options={f.options.map((o) => ({ value: o, label: o }))}
        />
      ) : (
        <Input
          aria-label={tile.label}
          type={INPUT[f?.kind ?? "text"] ?? "text"}
          value={draft}
          maxLength={1000}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
        />
      )}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("details.action.cancel")}
        </Button>
        <Button type="submit" loading={busy} disabled={!ready}>
          {t("details.action.save")}
        </Button>
      </div>
    </form>
  );
}
