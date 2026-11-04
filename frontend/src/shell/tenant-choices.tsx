"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, House, Info, Search } from "lucide-react";
import { initialsOf } from "@/shell/user-menu";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, cn } from "@gerege-systems/ui";
import { api } from "@/shell/api";
import { resetAccess } from "@/shell/access";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { isHome } from "@/shell/workspace-kind.mjs";

export interface TenantOption {
  id: string;
  name: string;
  slug: string;
  /** "organisation" or "personal" — see src/shell/workspace-kind.mjs. */
  kind?: string;
  /** A person's test organisation (POST /me/sandbox): marked wherever it is
   *  named, so it is never mistaken for a company. */
  sandbox?: boolean;
  /** An organisation eID says this person may open, not registered here yet:
   *  its id is "eid:<register>", and choosing it registers it and goes in. */
  unregistered?: boolean;
}

const EID = "eid:";

/**
 * The answer is cached the way src/shell/access caches the identity: the switcher
 * appears in more than one place (rail mark, sidebar header, top bar, ribbon)
 * and opening one after another should not ask the server the same question
 * twice.
 */
let pending: Promise<{ tenants: TenantOption[]; active: string[] }> | null = null;
// eID's organisations this person may still open (GET /me/representations):
// none where they never signed in with eID, or the deployment has no eID.
let pendingEid: Promise<TenantOption[]> | null = null;

/** Forget the cached list. Sign-out and a completed switch both invalidate it. */
export function forgetTenants() {
  pending = null;
  pendingEid = null;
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
  const [activeIDs, setActiveIDs] = useState<string[]>([]);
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
    const request = (pending ??= api
      .getTenants()
      .then((answer) => ({ tenants: answer.tenants || [], active: answer.active || [] }))
      .catch((error) => {
        pending = null;
        throw error;
      }));
    request
      .then((value) => {
        if (!alive) return;
        setTenants(value.tenants);
        setActiveIDs(value.active);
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
    return () => {
      alive = false;
    };
  }, [active]);

  const switchTo = useCallback(
    async (id: string, stay = false) => {
      setSwitching(true);
      setFailed("");
      try {
        // Not registered yet: register it from eID (its first administrator),
        // then go in as with any other.
        if (id.startsWith(EID)) id = (await api.foundOrganisation(id.slice(EID.length), "")).workspace_id;
        await api.switchTenant(id);
        // Everything on screen was fetched for the workspace being left — the
        // menus, the permissions, every list on the page behind this control. A
        // full load is the only honest way to drop all of it at once.
        //
        // It lands on the workspace's landing app (src/shell/workspace-landing.ts) when it has
        // one this person can reach, else on its dashboard — the first entry of
        // the one Platform app, which every member of either kind is shown.
        resetAccess();
        forgetTenants();
        // `stay`: the page itself asked for an organisation (OrganisationOnly),
        // so it reloads where it is rather than at the dashboard.
        if (stay) {
          window.location.reload();
          return;
        }
        // Every workspace, and every app in it, opens on «Үйл ажиллагаа».
        window.location.assign("/account/requests");
      } catch (error) {
        setSwitching(false);
        setFailed(describeError(error, t));
      }
    },
    [t],
  );

  // Reading alongside, rather than switching to. The reload is the same
  // reasoning as a switch: every list on the screen behind this control was
  // fetched for the old set, and narrowing the set without dropping them would
  // leave rows on screen that the next request will not return.
  const toggleActive = useCallback(
    async (id: string, current: string) => {
      setSwitching(true);
      setFailed("");
      const next = activeIDs.includes(id) ? activeIDs.filter((x) => x !== id) : [...activeIDs, id];
      try {
        await api.setActiveTenants(next.includes(current) ? next : [...next, current]);
        resetAccess();
        forgetTenants();
        window.location.reload();
      } catch (error) {
        setSwitching(false);
        setFailed(describeError(error, t));
      }
    },
    [activeIDs, t],
  );

  // What a switcher lists: the memberships, then eID's organisations not yet
  // registered here, so a person with several opens each from the same list.
  const choices =
    tenants === null ? null : [...tenants, ...unregistered.map((o) => ({ ...o, slug: `${o.slug} · ${t("web.label.register_from_eid")}` }))];

  return { tenants, choices, activeIDs, switching, failed, switchTo, toggleActive };
}

/**
 * The rows themselves, so the header control and the account menu offer the
 * same list rather than two that drift. Each host supplies its own heading and
 * surrounding chrome.
 *
 * Rendered inside a design-system `DropdownMenuContent`: the rows are its
 * items, so the host's menu gives them keyboard navigation, typeahead and the
 * close-on-select every menu is expected to have.
 */
export function TenantChoices({
  current,
  tenants,
  activeIDs,
  switching,
  failed,
  onChoose,
  onStay,
  onToggleActive,
}: {
  current?: string;
  tenants: TenantOption[] | null;
  activeIDs?: string[];
  switching: boolean;
  failed: string;
  onChoose: (id: string) => void;
  /** Called when the current tenant is picked — nothing to switch, so the host
   *  just closes. */
  onStay: () => void;
  /** Read alongside the current one, rather than moving to it. */
  onToggleActive?: (id: string) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const homes = (tenants || []).filter((option) => isHome(option));
  const organisations = (tenants || []).filter((option) => !isHome(option));
  const needle = query.trim().toLocaleLowerCase();
  const shown = needle
    ? organisations.filter((option) => `${option.name} ${option.slug}`.toLocaleLowerCase().includes(needle))
    : organisations;

  // One row: its mark (the current on the brand colour, the rest each in a
  // tone of its own), its name and slug, and a filled check on the current.
  const row = (option: TenantOption) => {
    const isCurrent = option.id === current;
    const home = isHome(option);
    return (
      <DropdownMenuItem
        key={option.id}
        disabled={switching}
        onSelect={() => (isCurrent ? onStay() : onChoose(option.id))}
        className={cn(
          "gap-3 rounded-[14px] border p-2",
          isCurrent ? "border-[#c9d6ff] bg-accent-soft data-[highlighted]:bg-accent-soft dark:border-accent/40" : "border-transparent",
        )}
      >
        {/* The home wears a different mark and is called what it is. Its name
            is the person's own and its slug is derived from a user id, so
            neither answers "which of these am I in" — the person's name is
            already in the account menu. */}
        <span
          aria-hidden
          className={cn(
            "grid size-[38px] shrink-0 place-items-center text-xs [&_svg]:size-4",
            home ? "rounded-[11px] bg-background-muted text-muted" : "initials",
            isCurrent && !home && "border-[#c9d6ff]! bg-surface! dark:border-line!",
          )}
        >
          {home ? <House /> : initialsOf(option.name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="flex min-w-0 items-center gap-1.5">
            <b className={cn("truncate text-sm", isCurrent ? "text-accent-subtle-foreground" : "text-foreground")}>
              {home ? t("web.label.my_home") : option.name}
            </b>
          </span>
          <span className="truncate text-xs text-subtle">
            {home ? t("web.label.only_you") : <span className="font-mono">{option.slug}</span>}
          </span>
        </span>
        {isCurrent && (
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-full border border-[#c9d6ff] bg-surface text-accent dark:border-line"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        )}
      </DropdownMenuItem>
    );
  };
  const heading = (label: string, count?: number) => (
    <DropdownMenuLabel className="org-faint flex items-center justify-between px-2 pt-1.5 pb-1 text-[11px] font-extrabold tracking-[0.08em] uppercase">
      {label}
      {count !== undefined && <span className="font-mono font-semibold tracking-normal">{count}</span>}
    </DropdownMenuLabel>
  );

  return (
    <>
      {tenants === null && <p className="px-2 py-1.5 text-sm text-foreground-muted">{t("base.message.loading")}</p>}
      {/* A search only where a list is long enough to need one. Keys typed
          here are the field's: a menu would take them as typeahead. */}
      {organisations.length > 5 && (
        <label className="mx-0.5 mt-0.5 mb-1.5 flex h-10 items-center gap-2 rounded-full border border-line bg-background-subtle px-3.5 text-sm">
          <Search className="org-faint size-4 shrink-0" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder={t("web.action.search_tenants")}
            aria-label={t("web.action.search_tenants")}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-[#8a93b0]"
          />
        </label>
      )}
      {homes.map((option) => row(option))}
      {homes.length > 0 && organisations.length > 0 && <DropdownMenuSeparator className="mx-2" />}
      {tenants !== null && organisations.length > 0 && heading(t("web.view.tenants"), needle ? undefined : organisations.length)}
      {shown.map((option) => row(option))}
      {/* Reading alongside is offered only to somebody who has somewhere to
          read from: with one membership the whole idea is empty. It is kept
          apart from the rows above because the two do different things —
          switching moves where new records are written, this does not. */}
      {onToggleActive && organisations.filter((option) => option.id !== current && !option.unregistered).length > 0 && (
        <>
          <DropdownMenuSeparator className="mx-2" />
          {heading(t("web.label.read_alongside"))}
          {/* Organisations only: a home is one person's, and reading it
              alongside an organisation's records mixes the two. */}
          {organisations
            .filter((option) => option.id !== current && !option.unregistered)
            .map((option) => {
              const checked = (activeIDs || []).includes(option.id);
              return (
                // A drawn box, not the menu's check-only indicator: an
                // unchecked row there is bare text, and the old list drew a
                // real checkbox, which is what says "you can tick this".
                <DropdownMenuItem
                  key={option.id}
                  role="menuitemcheckbox"
                  aria-checked={checked}
                  disabled={switching}
                  // The page reloads with the new set; the menu need not shut first.
                  onSelect={(event) => {
                    event.preventDefault();
                    onToggleActive(option.id);
                  }}
                  className={cn("gap-2.5 px-2 py-1.5 text-sm font-semibold", !checked && "text-muted")}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-[18px] shrink-0 place-items-center rounded-[5px]",
                      checked ? "bg-accent text-on-accent" : "border-[1.5px] border-[#cbd3e6] bg-surface dark:border-line-strong",
                    )}
                  >
                    {checked && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className="truncate">{option.name}</span>
                </DropdownMenuItem>
              );
            })}
          <p className="org-faint px-2 pt-0.5 pb-1.5 text-xs leading-[1.45]">{t("web.message.read_alongside_hint")}</p>
        </>
      )}
      {tenants?.length === 1 && (
        <div className="mt-1 flex gap-2.5 rounded-[14px] border border-dashed border-[#dce2ef] bg-background-subtle p-3 dark:border-line-strong">
          <Info className="org-faint mt-px size-4 shrink-0" aria-hidden />
          <span className="flex flex-col gap-[3px]">
            <b className="text-xs text-foreground">{t("web.message.only_tenant")}</b>
            <span className="text-xs leading-[1.45] text-subtle">{t("web.message.only_tenant_hint")}</span>
          </span>
        </div>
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
