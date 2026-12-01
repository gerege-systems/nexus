"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The operators screen on a phone (the 2026-10 mobile prototype): the roster
// as rows with counts over them, each row opening a sheet with its facts and
// actions, the add flow as an «Урих» sheet, and the audit tab beside it.

import React, { useId, useState } from "react";
import Link from "next/link";
import { Clock, Search, UserPlus } from "lucide-react";

import { useAction } from "@/portals/admin/console/action";
import { useConsole } from "@/portals/admin/console/console";
import AuditTrail from "@/portals/admin/console/audit-trail";
import { cp, type CreatedOperator, type OperatorSummary } from "@/portals/admin/console/api";
import { HandoverDialog, ROLES } from "@/portals/admin/console/operator-handover";
import { PersonSheet, sheetButton } from "@/portals/admin/console/phone/person-sheet";
import { describeError } from "@/shared/api/error";
import { formatMoment, relativeDate } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import {
  PhoneCard,
  PhoneEmpty,
  PhoneLabel,
  PhonePageHead,
  PhonePersonRow,
  PhoneSearch,
  PhoneSheet,
  PhoneSubTabs,
  type PhoneTag,
} from "@/shared/phone-ui";
import { initialsOf } from "@/shell/user-menu";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const ROLE_TONE: Record<string, PhoneTag["tone"]> = { superadmin: "violet", operator: "blue", support: "sky", auditor: "amber" };

export default function OperatorsPhone({
  operators,
  loaded,
  failure,
  load,
  tab,
  onTab,
}: {
  operators: OperatorSummary[];
  loaded: boolean;
  failure: string;
  load: () => Promise<void>;
  tab: string;
  onTab: (tab: string) => void;
}) {
  const { t, locale } = useI18n();
  const m = (key: string, params?: Record<string, string>) => t(`cp.m.ops.${key}` as TranslationKey, params);
  const role = (value: string) => t(`cp.role.${value}` as "cp.role.operator");
  const { operator: me } = useConsole();
  const action = useAction();
  const superadmin = me.role === "superadmin";
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [handover, setHandover] = useState<CreatedOperator | null>(null);

  const needle = search.trim().toLowerCase();
  const found = operators.filter((row) => !needle || `${row.name} ${row.email}`.toLowerCase().includes(needle));
  // An operator added but not yet enrolled cannot sign in: the prototype's pending invite.
  const isPending = (row: OperatorSummary) => !row.enrolled && !row.disabled_at;
  const listed = found.filter((row) => !isPending(row));
  const pending = found.filter(isPending);
  const open = operators.find((row) => row.id === openId);

  const head = (
    <>
      <PhonePageHead
        title={t("cp.section.operators")}
        sub={m("sub")}
        action={superadmin ? { label: m("invite"), icon: <UserPlus aria-hidden />, onClick: () => setInviting(true) } : undefined}
      />
      <PhoneSubTabs
        label={t("cp.section.operators")}
        items={["list", "audit"].map((key) => ({
          key,
          label: t(key === "audit" ? "cp.section.audit" : "cp.section.operators"),
          on: (tab === "audit" ? "audit" : "list") === key,
          onClick: () => onTab(key),
        }))}
      />
    </>
  );

  const sheets = (
    <>
      {open ? (
        <OperatorSheet
          row={open}
          you={open.id === me.id}
          superadmin={superadmin}
          onClose={() => setOpenId(null)}
          run={(request) => {
            setOpenId(null);
            action.run({ ...request, onDone: load });
          }}
        />
      ) : null}
      <InviteSheet
        open={inviting}
        onOpenChange={setInviting}
        onAdded={(created) => {
          setInviting(false);
          setHandover(created);
          void load();
        }}
      />
      {handover ? (
        <HandoverDialog
          created={handover}
          onClose={() => {
            setHandover(null);
            void load();
          }}
        />
      ) : null}
      {action.dialog}
    </>
  );

  if (tab === "audit")
    return (
      <>
        {head}
        <AuditTrail />
        {sheets}
      </>
    );

  const tile = "flex min-w-0 flex-col gap-0.5 rounded-2xl border border-line bg-surface p-3";
  const tileValue = "text-[22px] leading-[1.2] font-extrabold";
  const tileLabel = "truncate text-xs text-muted";

  return (
    <>
      {head}
      {failure ? (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {failure}
        </p>
      ) : null}
      <PhoneSearch value={search} onChange={setSearch} placeholder={m("search")} />
      <div className="grid grid-cols-3 gap-2">
        <div className={tile}>
          <b className={cn(tileValue, "text-foreground")}>{operators.length}</b>
          <span className={tileLabel}>{m("total")}</span>
        </div>
        <div className={cn(tile, "tone-violet border-[var(--tone-line)] bg-[var(--tone-soft)]")}>
          <b className={cn(tileValue, "text-[var(--tone-ink)]")}>{operators.filter((row) => row.role === "superadmin").length}</b>
          <span className={tileLabel}>{role("superadmin")}</span>
        </div>
        <div className={tile}>
          <b className={cn(tileValue, "text-foreground")}>{operators.filter(isPending).length}</b>
          <span className={tileLabel}>{m("invites")}</span>
        </div>
      </div>

      <PhoneLabel>{m("count", { n: String(listed.length) })}</PhoneLabel>
      <PhoneCard>
        {listed.map((row) => (
          <PhonePersonRow
            key={row.id}
            name={row.name}
            sub={row.email}
            initials={initialsOf(row.name)}
            you={row.id === me.id}
            tags={[
              { label: role(row.role), tone: ROLE_TONE[row.role] ?? "slate" },
              ...(row.disabled_at ? [{ label: t("cp.state.disabled"), tone: "red" as const }] : []),
            ]}
            last={relativeDate(row.last_login_at ?? undefined, t("cp.state.never"), locale)}
            onClick={() => setOpenId(row.id)}
          />
        ))}
        {listed.length === 0 ? (
          loaded ? (
            <PhoneEmpty icon={<Search />} title={t("cp.message.no_people")} />
          ) : (
            <p role="status" className="m-0 flex items-center justify-center gap-2 py-8 text-sm text-muted">
              <Spinner size="sm" decorative />
              {t("base.message.loading")}
            </p>
          )
        ) : null}
      </PhoneCard>

      <section className="flex flex-col gap-2">
        <PhoneLabel>{m("pending")}</PhoneLabel>
        {pending.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => setOpenId(row.id)}
            className="flex items-center gap-3 rounded-2xl border border-line bg-surface py-3 ps-4 pe-3 text-start text-foreground"
          >
            <span
              aria-hidden
              className="tone-amber grid size-10 shrink-0 place-items-center rounded-[30%] bg-[var(--tone-soft)] text-[var(--tone-ink)]"
            >
              <Clock className="size-[18px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <b className="truncate text-sm font-bold">{row.name || row.email}</b>
              <span className="truncate text-xs text-subtle">{m("pending_row", { role: role(row.role) })}</span>
            </span>
          </button>
        ))}
        {pending.length === 0 ? (
          <button
            type="button"
            disabled={!superadmin}
            onClick={() => setInviting(true)}
            className="flex items-center gap-3.5 rounded-[20px] border border-dashed border-accent/40 bg-surface px-4 py-[18px] text-start text-foreground"
          >
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-subtle-foreground"
            >
              <UserPlus className="size-5" />
            </span>
            <span className="flex flex-1 flex-col gap-[3px]">
              <b className="text-sm font-bold">{m("no_invites")}</b>
              <span className="text-xs leading-[1.4] text-subtle">{m("no_invites_note")}</span>
            </span>
            {superadmin ? <span className="text-[13px] font-extrabold text-accent-subtle-foreground">{m("invite")}</span> : null}
          </button>
        ) : null}
      </section>

      <section className="flex flex-col gap-2.5 rounded-[20px] border border-line bg-surface px-4 py-3.5">
        <b className="text-[13px] font-bold text-foreground">{m("levels")}</b>
        {ROLES.map((value) => (
          <div key={value} className="flex gap-2.5 text-xs leading-[1.45] text-muted">
            <span
              className={cn(
                "h-[18px] shrink-0 rounded-full bg-[var(--tone-soft)] px-2 font-bold whitespace-nowrap text-[var(--tone-ink)]",
                `tone-${ROLE_TONE[value]}`,
              )}
            >
              {role(value)}
            </span>
            {m(`level.${value}`)}
          </div>
        ))}
      </section>
      {sheets}
    </>
  );
}

type Run = { title: string; detail: string; danger?: boolean; perform: () => Promise<unknown> };

/** One operator: the facts, and — for a superadmin, on somebody else — the role, the audit and suspending. */
function OperatorSheet({
  row,
  you,
  superadmin,
  onClose,
  run,
}: {
  row: OperatorSummary;
  you: boolean;
  superadmin: boolean;
  onClose: () => void;
  run: (request: Run) => void;
}) {
  const { t } = useI18n();
  const m = (key: string) => t(`cp.m.ops.${key}` as TranslationKey);
  const role = (value: string) => t(`cp.role.${value}` as "cp.role.operator");
  const [picking, setPicking] = useState(false);
  const may = superadmin && !you;
  const status = row.disabled_at ? t("cp.state.disabled") : row.enrolled ? t("cp.state.normal") : t("cp.state.enrolment_pending");
  return (
    <PersonSheet
      open
      onOpenChange={(next) => !next && onClose()}
      name={row.name}
      sub={row.email}
      initials={initialsOf(row.name)}
      facts={[
        { label: t("cp.field.role"), value: role(row.role) },
        { label: t("cp.field.status"), value: status, good: !row.disabled_at && row.enrolled },
        { label: t("cp.field.last_login"), value: formatMoment(row.last_login_at) || t("cp.state.never") },
        { label: t("cp.field.created"), value: formatMoment(row.created_at) },
      ]}
    >
      {picking ? (
        <div role="radiogroup" aria-label={t("cp.field.role")} className="flex flex-col gap-1">
          {ROLES.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={row.role === value}
              onClick={() =>
                value === row.role
                  ? setPicking(false)
                  : run({
                      title: t("cp.action.change_role"),
                      detail: `${row.email} → ${role(value)}`,
                      perform: () => cp.setOperatorRole(row.id, value),
                    })
              }
              className={cn(
                "flex min-h-[52px] items-center rounded-[14px] border px-3.5 text-start text-[15px] text-foreground",
                row.role === value ? "border-accent/40 bg-accent-soft font-extrabold" : "border-line bg-surface font-semibold",
              )}
            >
              {role(value)}
            </button>
          ))}
        </div>
      ) : (
        <div className={cn("grid gap-2", may && "grid-cols-2")}>
          {may ? (
            <button type="button" onClick={() => setPicking(true)} className={sheetButton.main}>
              {m("change_role")}
            </button>
          ) : null}
          <Link href={`/cp/operators?tab=audit&target_type=operator&target_id=${row.id}`} onClick={onClose} className={sheetButton.plain}>
            {m("events")}
          </Link>
        </div>
      )}
      {may ? (
        <button
          type="button"
          onClick={() =>
            run({
              title: row.disabled_at ? t("cp.action.enable") : t("cp.action.disable"),
              detail: row.email,
              danger: !row.disabled_at,
              perform: () => cp.setOperatorEnabled(row.id, !!row.disabled_at),
            })
          }
          className={row.disabled_at ? sheetButton.plain : sheetButton.danger}
        >
          {row.disabled_at ? t("cp.action.enable") : m("suspend")}
        </button>
      ) : null}
    </PersonSheet>
  );
}

/** The add-operator flow as the prototype's «Оператор урих» sheet: the register, the address and name, the role. */
function InviteSheet({
  open,
  onOpenChange,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (created: CreatedOperator) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [registration, setRegistration] = useState("");
  const [looking, setLooking] = useState(false);
  const [found, setFound] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("operator");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function lookUp() {
    if (!registration.trim()) return;
    setLooking(true);
    setFailure("");
    try {
      const person = await cp.findPerson(registration.trim());
      setName(person.name);
      if (person.email) setEmail(person.email);
      setRegistration(person.registration_number);
      setFound(true);
    } catch (error) {
      setFound(false);
      setFailure(describeError(error, t));
    } finally {
      setLooking(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      onAdded(await cp.addOperator({ email, name, role }));
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PhoneSheet open={open} onOpenChange={onOpenChange} title={t("cp.m.ops.invite_title" as TranslationKey)}>
      <form onSubmit={submit} className="flex flex-col gap-3.5 pt-1">
        {failure ? (
          <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
            {failure}
          </p>
        ) : null}
        <div className="flex items-end gap-2">
          <Field className="min-w-0 flex-1">
            <FieldLabel htmlFor={`${id}-reg`}>{t("cp.field.registration")}</FieldLabel>
            <Input id={`${id}-reg`} value={registration} onChange={(event) => setRegistration(event.target.value)} />
          </Field>
          <Button
            variant="outline"
            onClick={() => void lookUp()}
            disabled={!registration.trim()}
            loading={looking}
            leadingIcon={<Search />}
          >
            {t("cp.action.look_up")}
          </Button>
        </div>
        {found ? (
          <p className="m-0 rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent">{t("cp.message.from_the_register", { name })}</p>
        ) : null}
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>{t("cp.field.email")}</FieldLabel>
          <Input id={`${id}-email`} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>{t("cp.field.name")}</FieldLabel>
          <Input id={`${id}-name`} required value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-foreground">{t("cp.field.role")}</span>
          <div role="radiogroup" aria-label={t("cp.field.role")} className="grid grid-cols-2 gap-1 rounded-[14px] bg-background-muted p-1">
            {ROLES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={role === value}
                onClick={() => setRole(value)}
                className={cn(
                  "h-[42px] truncate rounded-[11px] px-2 text-sm font-bold",
                  role === value ? "bg-surface text-foreground shadow-[0_1px_3px_rgb(15_26_74/12%)]" : "text-muted",
                )}
              >
                {t(`cp.role.${value}` as "cp.role.operator")}
              </button>
            ))}
          </div>
        </div>
        <span className="text-xs leading-[1.45] text-subtle">{t("cp.m.ops.invite_note" as TranslationKey)}</span>
        <button
          type="submit"
          disabled={busy}
          className="flex h-[52px] items-center justify-center gap-2 rounded-[14px] bg-accent text-[15px] font-bold text-on-accent disabled:opacity-60"
        >
          {busy ? <Spinner size="sm" decorative /> : null}
          {t("cp.m.ops.invite" as TranslationKey)}
        </button>
      </form>
    </PhoneSheet>
  );
}
