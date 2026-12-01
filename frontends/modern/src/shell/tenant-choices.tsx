"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Search } from "lucide-react";
import { initialsOf } from "@/shell/account-menu";
import { DropdownMenuItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { api } from "@/shell/api";
import { resetAccess } from "@/shell/access";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { isHome } from "@/shell/workspace-kind.mjs";
import { landingFor } from "@/shell/switch-landing";

export interface TenantOption {
  id: string;
  name: string;
  slug: string;
  /** "organisation" or "personal" — see src/shell/workspace-kind.mjs. */
  kind?: string;
  /** A person's test organisation (POST /me/sandbox): marked wherever it is
   *  named, so it is never mistaken for a company. */
  sandbox?: boolean;
  /** An organisation e-ID says this person may open, not registered here yet:
   *  its id is "eid:<register>", and choosing it registers it and goes in. */
  unregistered?: boolean;
  /** An organisation's own logo (its profile's), "" or absent where it set none. */
  logo_url?: string;
}

const EID = "eid:";

/**
 * The answer is cached the way src/shell/access caches the identity: the switcher
 * appears in more than one place (rail mark, sidebar header, top bar, ribbon)
 * and opening one after another should not ask the server the same question
 * twice.
 */
let pending: Promise<TenantOption[]> | null = null;
// e-ID's organisations this person may still open (GET /me/representations):
// none where they never signed in with e-ID, or the deployment has no e-ID.
let pendingEid: Promise<TenantOption[]> | null = null;
// The organisations this person asked to join, still waiting for an answer (GET /me/items, «join_request»).
let pendingAsks: Promise<JoinAsk[]> | null = null;

/** A request to join an organisation, not answered yet. */
export interface JoinAsk {
  id: string;
  name: string;
}

/** Forget the cached list. Sign-out and a completed switch both invalidate it. */
export function forgetTenants() {
  pending = null;
  pendingEid = null;
  pendingAsks = null;
}

/**
 * The tenants the signed-in person may act for, fetched the first time a
 * control that offers them is opened rather than with the shell: most people
 * hold one membership and will never open either.
 */
export function useTenants(active: boolean) {
  const { t } = useI18n();
  const [tenants, setTenants] = useState<TenantOption[] | null>(null);
  const [unregistered, setUnregistered] = useState<TenantOption[]>([]);
  const [asks, setAsks] = useState<JoinAsk[]>([]);
  const [switching, setSwitching] = useState(false);
  // What went wrong, not merely that something did. A switch can be refused
  // for a reason the person can act on — the organisation is in Maintenance,
  // they are no longer a member — and "try again" is the wrong advice for both.
  const [failed, setFailed] = useState("");

  useEffect(() => {
    if (!active) return;
    let alive = true;
    // Never cache the failure: a rejected promise left in place would answer
    // every later opening with the error that belonged to one moment.
    const request = (pending ??= Promise.resolve()
      .then(() => api.getTenants())
      .then((answer) => answer.tenants || [])
      .catch((error) => {
        pending = null;
        throw error;
      }));
    request
      .then((value) => {
        if (!alive) return;
        setTenants(value);
      })
      .catch(() => alive && setTenants([]));
    (pendingEid ??= Promise.resolve()
      .then(() => api.getMyRepresentations())
      .then((answer) =>
        (answer.representations || [])
          .filter((r) => r.can_found)
          .map((r) => ({ id: EID + r.register, name: r.name, slug: r.register, kind: "organisation", unregistered: true })),
      )
      .catch(() => [])).then((value) => alive && setUnregistered(value));
    (pendingAsks ??= Promise.resolve()
      .then(() => api.getMyItems())
      .then((answer) =>
        (answer.items || [])
          .filter((item) => item.code === "join_request" && item.status === "PENDING")
          .map((item) => ({ id: item.id, name: item.provider })),
      )
      .catch(() => [])).then((value) => alive && setAsks(value));
    return () => {
      alive = false;
    };
  }, [active]);

  const switchTo = useCallback(
    async (id: string, stay = false) => {
      setSwitching(true);
      setFailed("");
      // Its address (/org/<slug>/…); one registered from e-ID below gets its register as the slug.
      const address = (tenants || []).find((option) => option.id === id)?.slug ?? (id.startsWith(EID) ? id.slice(EID.length) : "");
      try {
        // Not registered yet: register it from e-ID (its first administrator),
        // then go in as with any other.
        if (id.startsWith(EID)) id = (await api.foundOrganisation(id.slice(EID.length), "")).workspace_id;
        await api.switchTenant(id);
        // Everything on screen was fetched for the workspace being left — the
        // menus, the permissions, every list on the page behind this control. A
        // full load is the only honest way to drop all of it at once.
        //
        resetAccess();
        forgetTenants();
        // `stay`: the page itself asked for an organisation (OrganisationOnly),
        // so it reloads where it is rather than at the dashboard.
        if (stay) {
          window.location.reload();
          return;
        }
        // Where the person last was on that side: the same organisation screen, or their own last page (./switch-landing).
        const home = (tenants || []).some((option) => option.id === id && isHome(option));
        // In an organisation, what this person may open there decides how near it can land; unread, its «Нүүр»'s side.
        const menus = home ? undefined : await api.getMenus().catch(() => []);
        window.location.assign(landingFor(home, address, menus));
      } catch (error) {
        setSwitching(false);
        setFailed(describeError(error, t));
      }
    },
    [t, tenants],
  );

  // What a switcher lists: the memberships, then e-ID's organisations not yet
  // registered here, so a person with several opens each from the same list.
  const choices =
    tenants === null ? null : [...tenants, ...unregistered.map((o) => ({ ...o, slug: `${o.slug} · ${t("web.label.register_from_eid")}` }))];

  return { tenants, choices, asks, switching, failed, switchTo };
}

/**
 * The rows themselves, so the header control and the account menu offer the
 * same list rather than two that drift. Each host supplies its own heading and
 * surrounding chrome.
 *
 * Rendered inside a design-system `DropdownMenuContent`: the rows are its
 * items, so the host's menu gives them keyboard navigation, typeahead and the
 * close-on-select every menu is expected to have.
 *
 * In sections: the organisations (⌘1…⌘9), the organisations they asked to join and wait for. The
 * person's own home is not a row: going home is the profile dropdown's card (UserMenu). ⌘/Ctrl and a digit chooses
 * while the menu is open.
 */
export function TenantChoices({
  current,
  currentSub,
  tenants,
  asks = [],
  switching,
  failed,
  onChoose,
  onStay,
}: {
  current?: string;
  /** What the current row says under its name (the role, the members) — the others show their address. */
  currentSub?: string;
  tenants: TenantOption[] | null;
  asks?: JoinAsk[];
  switching: boolean;
  failed: string;
  onChoose: (id: string) => void;
  /** Called when the current tenant is picked — nothing to switch, so the host
   *  just closes. */
  onStay: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const organisations = (tenants || []).filter((option) => !isHome(option));
  const needle = query.trim().toLocaleLowerCase();
  const shown = needle
    ? organisations.filter((option) => `${option.name} ${option.slug}`.toLocaleLowerCase().includes(needle))
    : organisations;
  // ⌘1… the organisations on screen.
  const keyed = shown.slice(0, 9);
  const choose = (option: TenantOption) => (option.id === current ? onStay() : onChoose(option.id));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || !/^[1-9]$/.test(event.key)) return;
      const option = keyed[Number(event.key) - 1];
      if (!option || switching) return;
      event.preventDefault();
      choose(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const mark = (name: string, on = false) => (
    <span
      aria-hidden
      className={cn(
        "initials grid size-[38px] shrink-0 place-items-center text-xs",
        on && "border-accent-border! bg-surface! dark:border-line!",
      )}
    >
      {initialsOf(name)}
    </span>
  );
  const kbd = (text: string) => (
    <kbd className="org-faint shrink-0 rounded-[6px] border border-line bg-surface px-1.5 py-px font-mono text-[11px]">{text}</kbd>
  );
  // One row: its mark, its name and what it is, its shortcut — the current one on the brand colour with a check.
  const row = (option: TenantOption, sub: React.ReactNode) => {
    const isCurrent = option.id === current;
    const key = keyed.indexOf(option);
    return (
      <DropdownMenuItem
        key={option.id}
        disabled={switching}
        onSelect={() => choose(option)}
        className={cn(
          "gap-3 rounded-[14px] border p-2",
          isCurrent ? "border-accent-border bg-accent-soft data-[highlighted]:bg-accent-soft dark:border-accent/40" : "border-transparent",
        )}
      >
        {mark(isHome(option) ? t("web.label.my_home") : option.name, isCurrent)}
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <b className={cn("truncate text-sm", isCurrent ? "text-accent-subtle-foreground" : "text-foreground")}>
            {isHome(option) ? t("web.label.my_home") : option.name}
          </b>
          <span className="truncate text-xs text-subtle">{sub}</span>
        </span>
        {isCurrent ? (
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-full border border-accent-border bg-surface text-accent dark:border-line"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        ) : (
          key >= 0 && kbd(`⌘${key + 1}`)
        )}
      </DropdownMenuItem>
    );
  };
  const heading = (label: string, count?: number) => (
    <DropdownMenuLabel className="org-faint px-2 pt-2 pb-1 text-[11px] font-extrabold tracking-[0.08em] uppercase">
      {label}
      {count !== undefined && ` · ${count}`}
    </DropdownMenuLabel>
  );
  const sub = (option: TenantOption) =>
    option.id === current && currentSub ? currentSub : <span className="font-mono">{option.slug}</span>;

  return (
    <>
      {/* Keys typed here are the field's: a menu would take them as typeahead. Esc still closes. */}
      <label className="mx-0.5 mt-0.5 mb-1 flex h-10 items-center gap-2 rounded-[12px] border border-line bg-background-subtle px-3 text-sm">
        <Search className="org-faint size-4 shrink-0" aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}
          placeholder={t("web.action.search_tenants")}
          aria-label={t("web.action.search_tenants")}
          className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-subtle"
        />
        {kbd("Esc")}
      </label>
      {tenants === null && <p className="px-2 py-1.5 text-sm text-foreground-muted">{t("base.message.loading")}</p>}
      {tenants !== null && organisations.length > 0 && heading(t("web.view.tenants"), needle ? undefined : organisations.length)}
      {shown.map((option) => row(option, sub(option)))}
      {asks.length > 0 && !needle && (
        <>
          {heading(t("web.view.my_requests"))}
          {asks.map((ask) => (
            <div key={ask.id} className="flex items-center gap-3 rounded-[14px] p-2">
              {mark(ask.name)}
              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <b className="truncate text-sm text-foreground">{ask.name}</b>
                <span className="truncate text-xs text-warning">{t("web.message.join_pending")}</span>
              </span>
            </div>
          ))}
        </>
      )}
      {failed !== "" && (
        <div
          role="alert"
          className="tone-red mt-1 flex gap-2.5 rounded-[14px] border border-[var(--tone-line)] bg-[var(--tone-soft)] p-3 text-[var(--tone-ink)]"
        >
          <AlertTriangle className="mt-px size-4 shrink-0 text-[var(--tone-fg)]" aria-hidden />
          <span className="flex flex-col gap-[3px] text-xs leading-[1.45]">
            <b>{t("web.message.tenant_switch_failed_t")}</b>
            <span>{failed === "unknown" ? t("web.message.tenant_switch_failed") : failed}</span>
          </span>
        </div>
      )}
    </>
  );
}
