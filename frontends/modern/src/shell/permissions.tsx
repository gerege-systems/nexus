"use client";

/**
 * Client-side permission checks, so a screen can shape itself around what the
 * caller may actually do.
 *
 * These are presentation only. Every endpoint behind them enforces the same
 * rule server-side — hiding a button is a courtesy to the user, never the
 * control.
 */

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2, Lock } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";
import { useTenants } from "@/shell/tenant-choices";
import { useAccess as useIdentity } from "@/shell/access";
import { useI18n } from "@/shared/i18n";
import { homeScreensVisible, organisationScreensVisible, isHome } from "@/shell/workspace-kind.mjs";
import { ANY_ORG, orgIdIn, withOrgId } from "@/shared/org-path";

type Access = { loading: boolean; allowed: boolean; isAdmin: boolean };

/**
 * useAccess answers, for one permission, what this caller may do with it.
 *
 * It is a shape over src/shell/access, which holds the one identity request the whole
 * shell shares — asking again per screen would have meant a /auth/me for every
 * component that wanted to hide a button.
 *
 * Administrators bypass the permission check server-side and come back with an
 * empty permission list, so the flag is honoured separately: otherwise an admin
 * would be shown a read-only screen.
 */
export function useAccess(permission?: string): Access {
  const identity = useIdentity();
  return {
    loading: !identity.ready,
    isAdmin: identity.isAdmin,
    allowed: identity.isAdmin || !permission || identity.can(permission),
  };
}

/**
 * ReadOnlyNote explains why the actions are missing.
 *
 * Without it a member holding only the read permission sees create, rotate and
 * delete controls and finds out they cannot use them from a raw 403 after the
 * click.
 */
export function ReadOnlyNote({ permission }: { permission: string }) {
  const { t } = useI18n();
  return (
    <Alert variant="default" icon={<Lock className="mt-0.5 size-4 shrink-0" aria-hidden />} className="text-xs text-muted">
      {t("base.message.read_only")} <code className="font-mono text-muted">{permission}</code>
    </Alert>
  );
}

/**
 * AdminOnly replaces a whole screen the caller cannot use.
 *
 * The alternative these pages shipped with was worse in both directions: the
 * integrations screen swallowed the 403 and rendered an empty list, which
 * reads as "you have no integrations", and the AI screen surfaced the raw
 * server string.
 */
export function AdminOnly() {
  const { t } = useI18n();
  return (
    <ErrorState variant="403" headingLevel={2} title={t("base.message.admin_only_title")} description={t("base.message.admin_only_body")} />
  );
}

/**
 * OrganisationOnly holds an organisation's screen back while the session
 * stands in the person's home.
 *
 * Every sign-in opens at home (auth.FirstTenantFor), so a link or a
 * BRAND_HOME_PATH that points at an organisation's screen used to land there
 * with no permission at all: a "read only" note, a 403 and an empty list,
 * which reads as the app being broken. Here the screen asks for the
 * organisation instead — and with only one to choose, moves there itself and
 * stays on the same page.
 */
export function OrganisationOnly({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const identity = useIdentity();
  // An address that names its organisation (/org/<slug>/…) is the screen's to answer, which offers that one
  // rather than any (portals/org/organisation/org-address).
  const named = orgIdIn(usePathname() ?? "");
  const atHome = identity.ready && homeScreensVisible(identity.me?.workspace_kind) && (!named || named === ANY_ORG);
  const { tenants, switching, failed, switchTo } = useTenants(atHome);
  const organisations = tenants?.filter((option) => !isHome(option)) ?? null;
  const only = organisations?.length === 1 ? organisations[0].id : "";

  useEffect(() => {
    if (only && !failed) void switchTo(only, true);
  }, [only, failed, switchTo]);

  if (!identity.ready) return <Spinner />;
  if (!atHome) return <>{children}</>;
  if (organisations === null || (only && !failed)) return <Spinner />;

  return (
    <ErrorState
      variant="403"
      headingLevel={2}
      title={t("web.message.organisation_only_title")}
      description={t(organisations.length ? "web.message.organisation_only_body" : "web.message.organisation_only_none")}
      action={
        <div className="flex flex-col gap-2">
          {organisations.map((option) => (
            <Button key={option.id} variant="outline" disabled={switching} onClick={() => switchTo(option.id, true)}>
              <Building2 aria-hidden /> {option.name}
            </Button>
          ))}
          {failed !== "" && (
            <p role="alert" className="text-xs text-danger-text">
              {failed}
            </p>
          )}
        </div>
      }
    />
  );
}

/**
 * HomeOnly is OrganisationOnly's mirror: the person's own screens (/me — the
 * home, the profile) are the home's, so opened from inside an organisation —
 * the account menu's «Миний профайл», a link — the session moves to the home
 * and stays on the same page, instead of showing the home's screen with the
 * organisation's panel and switcher around it.
 */
export function HomeOnly({ children }: { children: React.ReactNode }) {
  const identity = useIdentity();
  const inOrganisation = identity.ready && organisationScreensVisible(identity.me?.workspace_kind);
  const { tenants, failed, switchTo } = useTenants(inOrganisation);
  const home = tenants?.find((option) => isHome(option))?.id ?? "";

  useEffect(() => {
    if (home && !failed) void switchTo(home, true);
  }, [home, failed, switchTo]);

  if (!identity.ready) return <Spinner />;
  if (!inOrganisation) return <>{children}</>;
  // No home on the list (or the move refused): the screen as it is, and why.
  if (tenants !== null && (!home || failed)) {
    return (
      <>
        {failed ? (
          <p role="alert" className="mb-4 text-sm text-danger-text">
            {failed}
          </p>
        ) : null}
        {children}
      </>
    );
  }
  return <Spinner />;
}

/**
 * MovesToOrganisation is for the screens both portals have (messages, services): the person's at /me/…, an
 * organisation's at /org/<slug>/…. Opened at /me/… while the session stands in an organisation — an older link,
 * a notification — the address becomes the organisation's, the rest of it kept. A link that names another
 * workspace (&w=, a notification's) is the screen's to follow: it moves there first, and lands back here.
 * `exact`: only the screen itself moves; the ones under it are the person's alone.
 */
export function MovesToOrganisation(props: { exact?: string; children: React.ReactNode }) {
  return (
    <Suspense fallback={<Spinner />}>
      <Moves {...props} />
    </Suspense>
  );
}

function Moves({ exact, children }: { exact?: string; children: React.ReactNode }) {
  const identity = useIdentity();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const w = useSearchParams().get("w") ?? "";
  const id = identity.me?.tenant_id ?? "";
  const address = identity.me?.tenant_slug ?? "";
  const inOrganisation = identity.ready && organisationScreensVisible(identity.me?.workspace_kind) && (!exact || pathname === exact);
  const moves = inOrganisation && (!w || w === id);

  useEffect(() => {
    if (moves)
      router.replace(withOrgId(address, pathname.replace(/^\/account(?=\/|$)/, "/org")) + window.location.search + window.location.hash);
  }, [moves, address, pathname, router]);

  if (!identity.ready || moves) return <Spinner />;
  return <>{children}</>;
}
