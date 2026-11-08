"use client";

/**
 * «Хэрэглэгчид ба эрх» of the organisation's settings (/board/org/settings/access), drawn by the
 * board (the layout of contract.mn's): the invitation link, the people with their roles, and what
 * each role may do — read from the organisation's own roles and permissions, no app's business.
 * Changing a role stays the core's screen (/settings/access), linked from here.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Search } from "lucide-react";
import { Alert, cn } from "@gerege-systems/ui";

import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { initials } from "./frame";

type Overview = Awaited<ReturnType<typeof api.getAccessOverview>>;
type Role = Overview["roles"][number];

// The platform's roles first, in the order of what they may do; an organisation's own after.
const ORDER = ["root", "admin", "manager", "user"];
const rank = (code: string) => (ORDER.includes(code) ? ORDER.indexOf(code) : ORDER.length);

export function BoardPeople() {
  const { t } = useI18n();
  const { me } = useAccess();
  const [data, setData] = useState<Overview | null>(null);
  const [slug, setSlug] = useState("");
  const [failed, setFailed] = useState("");
  const [role, setRole] = useState("all");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.getAccessOverview().then(setData, (err) => setFailed(describeError(err, t)));
    api.getOrganisation().then(
      (o) => setSlug(o.slug),
      () => {},
    );
  }, [t]);

  const roles = useMemo(
    () => (data?.roles ?? []).filter((r) => r.active).sort((a, b) => rank(a.code) - rank(b.code) || a.name.localeCompare(b.name)),
    [data],
  );
  // A member's roles come as the roles' ids.
  const byId = new Map(roles.map((r) => [r.id, r]));
  const permissionName = new Map((data?.permissions ?? []).map((p) => [p.code, p.name || p.code]));
  const members = data?.members ?? [];
  const count = (id: string) => members.filter((m) => m.roles.includes(id)).length;
  const needle = query.trim().toLowerCase();
  const shown = members.filter(
    (m) => (role === "all" || m.roles.includes(role)) && (!needle || `${m.name} ${m.email}`.toLowerCase().includes(needle)),
  );
  const link = slug ? `${window.location.origin}/join/${slug}` : "";
  const granted = (ids: string[]) => new Set(ids.flatMap((id) => byId.get(id)?.permissions ?? [])).size;

  const badge = (r: Role | undefined, key: string) => (
    <span
      key={key}
      className={cn(
        "rounded-lg px-2.5 py-1 text-[12.5px] font-bold whitespace-nowrap",
        r?.code === "root" ? "bg-foreground text-background" : "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[var(--board)]",
      )}
    >
      {r?.name || "—"}
    </span>
  );
  const chip = (key: string, label: string, n: number) => (
    <button
      key={key}
      type="button"
      aria-pressed={role === key}
      onClick={() => setRole(key)}
      className={cn(
        "flex h-[52px] items-center gap-1.5 rounded-full border px-4 text-[14px] font-bold",
        role === key ? "border-[var(--board)] bg-[color-mix(in_srgb,var(--board)_12%,transparent)]" : "border-line bg-surface",
      )}
    >
      {label} <span className="font-semibold text-subtle">{n}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.people.title")}</h1>
          <span className="text-[13.5px] text-subtle">{t("board.people.count", { n: members.length })}</span>
        </div>
        {link ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="flex h-[52px] w-64 items-center truncate rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px]">
              {link}
            </span>
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}
              className="flex h-[52px] items-center rounded-[10px] bg-[var(--board)] px-4 text-[14px] font-extrabold text-on-accent"
            >
              {t(copied ? "board.people.copied" : "board.people.copy")}
            </button>
          </span>
        ) : null}
      </div>

      {failed ? <Alert variant="danger">{failed}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        {chip("all", t("board.people.all"), members.length)}
        {roles.filter((r) => count(r.id)).map((r) => chip(r.id, r.name, count(r.id)))}
        <label className="ml-auto flex h-[52px] w-full items-center gap-2 rounded-xl border border-line bg-surface px-3.5 sm:w-64">
          <Search aria-hidden className="size-4 text-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("board.people.search")}
            aria-label={t("board.people.search")}
            className="min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-subtle"
          />
        </label>
      </div>

      <section className="overflow-hidden rounded-[18px] border border-line bg-surface">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px] gap-4 border-b border-line px-[22px] py-3 text-[13px] font-bold text-subtle">
          <span>{t("board.people.person")}</span>
          <span>{t("board.people.role")}</span>
          <span className="text-center">{t("board.people.rights")}</span>
        </div>
        {shown.length === 0 ? (
          <p className="m-0 py-8 text-center text-[13.5px] text-subtle">{data ? t("board.people.none") : "…"}</p>
        ) : (
          shown.map((m) => (
            <div
              key={m.membership_id}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px] items-center gap-4 border-b border-line px-[22px] py-3.5 last:border-b-0"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[12px] font-extrabold text-[var(--board)]">
                  {initials(m.name) || "·"}
                </span>
                <span className="flex min-w-0 flex-col">
                  <b className="truncate text-[15px]">
                    {m.name}
                    {m.user_id === me?.id ? <span className="font-medium text-subtle"> ({t("board.people.you")})</span> : null}
                  </b>
                  <small className="truncate text-[13px] text-subtle">{m.email}</small>
                </span>
              </span>
              <span className="flex flex-wrap gap-1.5">
                {[...m.roles]
                  .filter((id) => byId.has(id))
                  .sort((a, b) => rank(byId.get(a)!.code) - rank(byId.get(b)!.code))
                  .map((id) => badge(byId.get(id), id))}
              </span>
              <span className="text-center text-[14px] font-bold">{granted(m.roles)}</span>
            </div>
          ))
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {roles.map((r) => (
          <section key={r.id} className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-[18px]">
            <span className="self-start">{badge(r, r.id)}</span>
            {r.description ? <p className="m-0 text-[13px] leading-snug text-subtle">{r.description}</p> : null}
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {r.permissions.slice(0, 3).map((p) => (
                <li key={p} className="flex items-start gap-2 text-[13.5px] leading-snug">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--board)]" />
                  {permissionName.get(p) || p}
                </li>
              ))}
              {r.permissions.length > 3 ? (
                <li className="text-[12.5px] text-subtle">{t("board.people.more", { n: r.permissions.length - 3 })}</li>
              ) : null}
            </ul>
          </section>
        ))}
      </div>

      <Matrix roles={roles} permissions={data?.permissions ?? []} />

      <Link href="/settings/access" className="self-start text-[13.5px] font-bold text-[var(--board)]">
        {t("board.people.edit")} →
      </Link>
    </div>
  );
}

/**
 * The rights matrix: every permission, grouped by the app that declares it, against every role —
 * a check where the role holds it. Read here; changed on the core's screen (/settings/access).
 */
function Matrix({ roles, permissions }: { roles: Role[]; permissions: Overview["permissions"] }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const held = new Map(roles.map((r) => [r.id, new Set(r.permissions)]));
  const needle = query.trim().toLowerCase();
  const groups = new Map<string, Overview["permissions"]>();
  for (const p of permissions.filter((p) => !needle || `${p.name} ${p.code} ${p.app}`.toLowerCase().includes(needle)))
    groups.set(p.app || "", [...(groups.get(p.app || "") ?? []), p]);
  const cols = `minmax(220px,1fr) repeat(${roles.length}, minmax(96px,120px))`;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex flex-col gap-0.5">
          <h2 className="m-0 text-[20px] font-extrabold">{t("board.people.matrix")}</h2>
          <span className="text-[13px] text-subtle">{t("board.people.matrix_sub", { n: permissions.length, r: roles.length })}</span>
        </div>
        <label className="flex h-[52px] w-full items-center gap-2 rounded-xl border border-line bg-surface px-3.5 sm:w-64">
          <Search aria-hidden className="size-4 text-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("board.people.matrix_search")}
            aria-label={t("board.people.matrix_search")}
            className="min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-subtle"
          />
        </label>
      </div>
      <div className="overflow-x-auto rounded-[18px] border border-line bg-surface">
        <div role="table" aria-label={t("board.people.matrix")} className="min-w-max">
          <div role="row" className="sticky top-0 grid border-b border-line bg-surface" style={{ gridTemplateColumns: cols }}>
            <span role="columnheader" className="px-[22px] py-3 text-[13px] font-bold text-subtle">
              {t("board.people.permission")}
            </span>
            {roles.map((r) => (
              <span key={r.id} role="columnheader" className="grid place-items-center px-2 py-3">
                <span
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[12.5px] font-bold whitespace-nowrap",
                    r.code === "root"
                      ? "bg-foreground text-background"
                      : "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[var(--board)]",
                  )}
                >
                  {r.name}
                </span>
              </span>
            ))}
          </div>
          {groups.size === 0 ? <p className="m-0 py-8 text-center text-[13.5px] text-subtle">{t("board.people.none")}</p> : null}
          {[...groups.entries()].map(([app, list]) => (
            <div key={app} role="rowgroup">
              <div
                role="row"
                className="border-b border-line bg-surface-hover px-[22px] py-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase"
              >
                <span role="cell">{app || t("web.services.platform")}</span>
              </div>
              {list.map((p) => (
                <div key={p.code} role="row" className="grid border-b border-line last:border-b-0" style={{ gridTemplateColumns: cols }}>
                  <span role="rowheader" className="flex min-w-0 flex-col px-[22px] py-3">
                    <b className="truncate text-[14px] font-semibold">{p.name || p.code}</b>
                    <small className="truncate text-[12px] text-subtle" title={p.description || p.code}>
                      {p.code}
                    </small>
                  </span>
                  {roles.map((r) => (
                    <span key={r.id} role="cell" className="grid place-items-center">
                      {held.get(r.id)?.has(p.code) ? (
                        <span className="grid size-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--board)_14%,transparent)] text-[var(--board)]">
                          <Check aria-label={t("board.people.has")} className="size-4" strokeWidth={3} />
                        </span>
                      ) : (
                        <span aria-label={t("board.people.lacks")} className="text-line-strong">
                          —
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
