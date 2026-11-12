"use client";

/**
 * The organisation's own front page, in the improved 2026-10 design: flat
 * cards on the canvas, each figure in the tone of what it counts. A new
 * organisation sees what is left to set up and its figures on their tone's
 * wash; once everything is in place the setup card goes and the figures show
 * who and what they count — the members' faces, the installed apps, the
 * profile's nine fields. The organisation's record is the Профайл tab
 * (/organisation opens it). The trail is an administrator's: it is every
 * member's actions, and the API sends it to nobody else.
 *
 * Everything on it is read from the organisation as it is. The setup steps
 * are done when the thing they ask for exists (a full profile, a second
 * member, an installed app); the profile figure counts src/shared/org-profile's nine
 * fields. Nothing is a target the platform made up.
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Building2,
  Check,
  ClipboardCheck,
  FileText,
  GitBranch,
  Hash,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
} from "lucide-react";

import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import { ActivityTab, Locked } from "@/features/organisation/activity-tab";
import { Glyph, What, Who } from "@/features/organisation/activity-row";
import { Go, OrganisationDashboardMobile, ago, type Step } from "@/features/organisation/dashboard-mobile";
import { usePhone } from "@/shared/hooks/use-phone";
import { initialsOf } from "@/shell/user-menu";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { TIME_ZONE } from "@/shared/datetime";
import { MenuIcon } from "@/shell/icons";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { joinPolicyFact, profileCompleteness, type Organisation } from "@/shared/org-profile";
import type { Tone } from "@/shared/tones";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;
type Translate = ReturnType<typeof useI18n>["t"];

const TABS = ["overview", "activity"] as const;
type Tab = (typeof TABS)[number] | "profile"; // the overview holds the record (one «Профайл»); "profile" scrolls to it

// The faces and app tiles: how many show before "+N".
const SHOWN = 5;

export default function OrganisationDashboardPage() {
  // ?tab= is read through useSearchParams, which Next wants inside a boundary.
  return (
    <Suspense fallback={<Loading />}>
      <OrganisationDashboard />
    </Suspense>
  );
}

function OrganisationDashboard() {
  const { t } = useI18n();
  // The store is an admin's, access control an admin's or manager's — the
  // same rule the menu follows (workspace/menu).
  const { me, isAdmin, can } = useAccess();
  const phone = usePhone();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [data, setData] = useState<Dashboard | null>(null);
  const [faces, setFaces] = useState<string[]>([]);
  const [apps, setApps] = useState<{ id: string; name: string; icon: string }[]>([]);
  const [failure, setFailure] = useState("");
  // The tab is the address's (?tab=), so the shell's panel lists the two
  // under Хянах самбар and marks the one that is open, and a link can name one.
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const tab: Tab = asked && (TABS as readonly string[]).includes(asked) ? (asked as Tab) : "overview";
  const setTab = useCallback(
    // The record is edited in Тохиргоо › Ерөнхий (features/organisation/organisation-profile there).
    (next: Tab) => (next === "profile" ? router.push("/settings/general") : router.replace(next === "overview" ? "?" : `?tab=${next}`)),
    [router],
  );

  const load = useCallback(async () => {
    setFailure("");
    try {
      const [org, dashboard] = await Promise.all([api.getOrganisation(), api.getOrganisationDashboard()]);
      setOrganisation(org);
      setData(dashboard);
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Who the members are and which apps are in: decoration on two figures, so
  // either failing (a non-admin cannot read access) only leaves them bare.
  useEffect(() => {
    if (isAdmin)
      void api
        .getAccessOverview?.()
        .then((o) => setFaces(o.members.map((m) => m.name || m.email)))
        .catch(() => {});
    void api
      .getMenus?.()
      .then((menus) => {
        const seen = new Map<string, { id: string; name: string; icon: string }>();
        // The workspace's own screens (Platform) and its settings (the store) are not installed apps.
        for (const m of menus)
          if (m.app_id && m.app_id !== "nexus.platform" && m.app_id !== "nexus.store" && !seen.has(m.app_id))
            seen.set(m.app_id, { id: m.app_id, name: m.app_name || m.label, icon: m.icon });
        setApps([...seen.values()]);
      })
      .catch(() => {});
  }, [isAdmin]);

  if (failure) return <Failure detail={failure} onRetry={() => void load()} />;
  if (!organisation || !data) return <Loading />;

  const name = organisation.name || organisation.legal_name || organisation.slug;
  const profile = profileCompleteness(organisation);
  const canAccess = can("join_requests.manage");
  const steps = setupSteps(organisation, data, profile.filled, profile.total, t, () => setTab("profile"));
  const settled = steps.every((step) => step.done);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hour12: false }).format(new Date())) % 24;
  const greet: TranslationKey =
    hour < 12 ? "core.dashboard.greet_morning" : hour < 18 ? "core.dashboard.greet_day" : "core.dashboard.greet_evening";
  const firstName = (me?.name || "").trim(); // the whole name, family and given
  const last = data.activity[0];

  const status = last
    ? t("core.dashboard.status", { when: ago(last.created_at, t), members: data.members, apps: data.apps })
    : t("core.dashboard.lede");

  // A phone gets its own arrangement of the same data, whichever design the board is in.
  if (phone)
    return (
      <OrganisationDashboardMobile
        data={data}
        name={name}
        profile={profile}
        steps={steps}
        settled={settled}
        status={settled ? status : t("core.dashboard.lede")}
        isAdmin={isAdmin}
        canAccess={canAccess}
        tab={tab === "activity" ? "activity" : "overview"}
        setTab={setTab}
      />
    );

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          {firstName ? <p className="text-sm font-semibold text-subtle">{t(greet, { name: firstName })}</p> : null}
          <h1 className="truncate text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">{name}</h1>
          {settled && last ? (
            <p className="flex items-center gap-2 text-sm text-subtle">
              <i aria-hidden className="size-[7px] rounded-full bg-success-solid" />
              {t("core.dashboard.status", { when: ago(last.created_at, t), members: data.members, apps: data.apps })}
            </p>
          ) : (
            <p className="text-sm text-subtle">{t("core.dashboard.lede")}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {canAccess ? (
            <Link
              href="/settings/members"
              className="motion-press inline-flex h-[42px] items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-bold text-foreground hover:bg-surface-hover dark:border-line-strong [&>svg]:size-4"
            >
              <UserPlus />
              {t("core.dashboard.invite")}
            </Link>
          ) : null}
          {isAdmin ? (
            <Link
              href="/apps"
              className="motion-press inline-flex h-[42px] items-center gap-2 rounded-full bg-accent px-[18px] text-sm font-bold text-on-accent [&>svg]:size-4"
            >
              <Store />
              {t("web.menu.app_store")}
            </Link>
          ) : null}
        </div>
      </header>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList
          aria-label={t("home.tab.label")}
          className="flex h-auto! w-max gap-1 rounded-full! border border-line bg-surface! p-1! shadow-none!"
        >
          {TABS.map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              className="org-tab motion-press after:hidden! h-9! rounded-full! px-[18px]! text-sm! font-semibold text-muted shadow-none! justify-center"
            >
              {value === "overview" ? t("core.dashboard.overview") : t(`home.tab.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="motion-tab mt-5 space-y-4">
          {isAdmin && !settled ? <Setup steps={steps} /> : null}

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Identity
              organisation={organisation}
              name={name}
              complete={profile.filled === profile.total}
              onProfile={() => setTab("profile")}
              isAdmin={isAdmin}
              canAccess={canAccess}
            />
            {settled ? (
              <>
                <Figure
                  tone="blue"
                  icon={<Users />}
                  label={t("core.dashboard.members")}
                  value={data.members}
                  unit={t("core.dashboard.unit.people")}
                  cta={canAccess ? { label: t("core.dashboard.cta.access"), href: "/settings/members" } : undefined}
                >
                  <Faces names={faces} total={data.members} />
                </Figure>
                <Figure
                  tone="violet"
                  icon={<LayoutGrid />}
                  label={t("core.dashboard.apps")}
                  value={data.apps}
                  unit={t("core.dashboard.unit.installed")}
                  cta={isAdmin ? { label: t("core.dashboard.cta.manage"), href: "/apps" } : undefined}
                >
                  <AppTiles apps={apps} total={data.apps} />
                </Figure>
                <Figure
                  tone="teal"
                  icon={<ClipboardCheck />}
                  label={t("core.dashboard.profile")}
                  value={
                    <>
                      {profile.filled}
                      <span className="org-ghost">/{profile.total}</span>
                    </>
                  }
                  unit={t("core.dashboard.unit.fields")}
                  cta={{ label: t("core.dashboard.cta.view"), onClick: () => setTab("profile") }}
                >
                  <span className="flex flex-col gap-2">
                    <span
                      className="grid gap-1"
                      style={{ gridTemplateColumns: `repeat(${profile.total}, minmax(0, 1fr))` }}
                      role="presentation"
                    >
                      {profile.items.map((item) => (
                        <span
                          key={item.id}
                          className={cn("h-2 rounded-[4px]", item.done ? "bg-[var(--tone-fg)]" : "bg-background-muted")}
                        />
                      ))}
                    </span>
                    <span className="text-xs text-subtle">{t("core.dashboard.note.printed")}</span>
                  </span>
                </Figure>
              </>
            ) : (
              <>
                <Starting
                  tone="blue"
                  icon={<Users />}
                  label={t("core.dashboard.members")}
                  value={data.members}
                  unit={t("core.dashboard.unit.people")}
                  note={data.members <= 1 ? t("core.dashboard.note.only_you") : t("core.dashboard.note.members", { n: data.members })}
                  cta={canAccess ? { label: t("core.dashboard.cta.invite"), href: "/settings/members" } : undefined}
                />
                <Starting
                  tone="violet"
                  icon={<LayoutGrid />}
                  label={t("core.dashboard.apps")}
                  value={data.apps}
                  unit={t("core.dashboard.unit.apps")}
                  note={data.apps === 0 ? t("core.dashboard.note.no_apps") : t("core.dashboard.note.apps")}
                  cta={isAdmin ? { label: t("core.dashboard.cta.store"), href: "/apps" } : undefined}
                />
                <Starting
                  tone="amber"
                  icon={<ClipboardCheck />}
                  label={t("core.dashboard.profile")}
                  value={profile.percent}
                  unit={t("core.dashboard.unit.complete")}
                  bar={profile.percent}
                  note={
                    profile.filled === profile.total
                      ? t("core.dashboard.note.complete")
                      : t("core.dashboard.note.missing", { n: profile.total - profile.filled })
                  }
                  cta={
                    profile.filled < profile.total ? { label: t("core.dashboard.cta.fill"), onClick: () => setTab("profile") } : undefined
                  }
                />
              </>
            )}
            <Week count={data.actions_last_7_days} active={settled} onActivity={() => setTab("activity")} />
          </div>

          {/* The trail, full width. The quick links that stood beside it went:
              each one was already the header's, the identity card's or a tab. */}
          <Recent data={data} onAll={() => setTab("activity")} />
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-5">
          <ActivityTab data={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Getting started: four steps, each done when what it asks for exists. */
function setupSteps(
  organisation: Organisation,
  data: Dashboard,
  filled: number,
  total: number,
  t: Translate,
  onProfile: () => void,
): Step[] {
  return [
    {
      done: true,
      tone: "teal",
      title: "core.dashboard.setup.created_t",
      text: "core.dashboard.setup.created_d",
      meta: organisation.slug,
      cta: t("core.dashboard.setup.done"),
    },
    {
      done: filled === total,
      tone: "amber",
      title: "core.dashboard.setup.profile_t",
      text: "core.dashboard.setup.profile_d",
      meta: `${filled} / ${total}`,
      cta: t("core.dashboard.cta.fill"),
      onClick: onProfile,
    },
    {
      done: data.members > 1,
      tone: "blue",
      title: "core.dashboard.setup.members_t",
      text: "core.dashboard.setup.members_d",
      meta: `${data.members} ${t("core.dashboard.unit.people")}`,
      cta: t("core.dashboard.cta.invite"),
      href: "/settings/members",
    },
    {
      done: data.apps > 0,
      tone: "violet",
      title: "core.dashboard.setup.app_t",
      text: "core.dashboard.setup.app_d",
      meta: `${data.apps} ${t("core.dashboard.unit.apps")}`,
      cta: t("core.dashboard.cta.store"),
      href: "/apps",
    },
  ];
}

function Setup({ steps }: { steps: Step[] }) {
  const { t } = useI18n();
  const done = steps.filter((step) => step.done).length;
  const bar = (
    <span className="h-2 flex-1 overflow-hidden rounded-full bg-background-muted dark:bg-background-muted">
      <span className="block h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
    </span>
  );
  return (
    <>
      <section className="tone-blue grid items-center gap-6 rounded-3xl border border-[var(--tone-line)] bg-surface px-6 py-[22px] lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="flex flex-col gap-2.5">
          <span className="text-[11px] font-extrabold tracking-[0.1em] text-[var(--tone-ink)]">{t("core.dashboard.setup.eyebrow")}</span>
          <b className="text-xl leading-[1.25] tracking-[-0.02em] text-foreground">{t("core.dashboard.setup.title")}</b>
          <span className="flex items-center gap-2.5">
            {bar}
            <b className="font-mono text-xs text-[var(--tone-ink)]">
              {done} / {steps.length}
            </b>
          </span>
        </div>
        <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => {
            const tone = step.done ? "teal" : step.tone;
            const body = (
              <>
                <span className="flex items-center justify-between">
                  <span
                    className={cn(
                      "grid size-[30px] place-items-center rounded-full border text-xs font-extrabold",
                      "border-[var(--tone-line)] bg-[var(--tone-soft)] text-[var(--tone-ink)]",
                    )}
                  >
                    {step.done ? <Check className="size-3.5" aria-hidden /> : index + 1}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--tone-ink)]">
                    {step.done ? t("core.dashboard.setup.done") : step.meta}
                  </span>
                </span>
                <b className={cn("text-sm", step.done ? "text-muted" : "text-foreground")}>{t(step.title)}</b>
                <span className="text-xs leading-[1.45] text-subtle">{t(step.text)}</span>
                <span className="mt-auto text-xs font-extrabold text-[var(--tone-ink)]">{step.cta}</span>
              </>
            );
            const classes = cn(
              "org-step flex min-h-32 w-full flex-col gap-2 rounded-2xl border border-[var(--tone-line)] p-3.5 text-start",
              `tone-${tone}`,
              step.done ? "bg-background-subtle dark:bg-[var(--tone-soft)]" : "bg-surface",
            );
            return (
              <li key={step.title} className="flex">
                {step.done ? (
                  <div className={classes}>{body}</div>
                ) : (
                  <Go href={step.href} onClick={step.onClick} className={classes}>
                    {body}
                  </Go>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

/** Who this organisation is: its mark, its name, its facts, and where to change them. */
function Identity({
  organisation,
  name,
  complete,
  onProfile,
  isAdmin,
  canAccess,
}: {
  organisation: Organisation;
  name: string;
  complete: boolean;
  onProfile: () => void;
  isAdmin: boolean;
  canAccess: boolean;
}) {
  const { t } = useI18n();
  const registered = Boolean(organisation.registration_number);
  const address = [organisation.province, organisation.district, organisation.khoroo, organisation.address_line].filter(Boolean).join(", ");
  const contact = [organisation.phone, organisation.email].filter(Boolean).join(" · ");
  // A parent that has not confirmed the claim yet is shown to the organisation's own people as waiting (migration 00208).
  const waiting = organisation.parent_name && organisation.parent_confirmed === false ? ` · ${t("details.status.pending")}` : "";
  const chips = [organisation.slug, organisation.timezone, organisation.currency].filter(Boolean);
  return (
    <section className="col-span-2 flex flex-col gap-5 rounded-3xl border border-line bg-surface p-6 xl:row-span-2">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-background-muted text-muted [&>svg]:size-4">
            <Building2 />
          </span>
          <b className="text-sm text-foreground">{t("web.menu.organisation")}</b>
        </span>
        <Registered registered={registered} />
      </div>
      <div className="flex min-w-0 items-center gap-[18px]">
        <button
          type="button"
          onClick={onProfile}
          aria-label={t("core.dashboard.edit_profile")}
          className="initials relative grid size-[76px] shrink-0 place-items-center text-[28px] tracking-[-0.02em]"
        >
          {organisation.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- the organisation's own logo URL
            <img src={organisation.logo_url} alt="" className="size-full rounded-[inherit] object-cover" />
          ) : (
            <span aria-hidden>{initialsOf(name)}</span>
          )}
          {registered ? (
            <span
              aria-hidden
              className="absolute -right-[5px] -bottom-[5px] grid size-[26px] place-items-center rounded-full border-[3px] border-surface bg-success-solid text-white [&>svg]:size-3"
            >
              <Check strokeWidth={3} />
            </span>
          ) : (
            <span
              aria-hidden
              className="absolute -right-1.5 -bottom-1.5 grid size-[26px] place-items-center rounded-full border border-accent-border bg-surface text-accent dark:border-line [&>svg]:size-3.5"
            >
              <Plus />
            </span>
          )}
        </button>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="truncate text-[28px] leading-[1.05] font-extrabold tracking-[-0.035em] text-foreground">{name}</p>
          {complete && organisation.legal_name ? (
            <p className="truncate text-sm font-semibold text-muted">{organisation.legal_name}</p>
          ) : null}
          {chips.length ? (
            complete ? (
              <span className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-[7px] bg-background-subtle px-2 py-[3px] font-mono text-[11px] font-semibold text-subtle dark:bg-background-muted"
                  >
                    {chip}
                  </span>
                ))}
              </span>
            ) : (
              <p className="truncate font-mono text-sm font-semibold text-subtle">{chips.join(" · ")}</p>
            )
          ) : null}
        </div>
      </div>

      {complete ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ["teal", <Hash key="i" />, t("core.dashboard.fact.reg_no"), organisation.registration_number, true],
              ["teal", <FileText key="i" />, t("core.dashboard.fact.tax_no"), organisation.tax_number, true],
              ["blue", <MapPin key="i" />, t("core.dashboard.fact.address"), address, false],
              ["blue", <Mail key="i" />, t("core.dashboard.fact.contact_t"), contact, false],
              [
                "violet",
                <GitBranch key="i" />,
                t("core.dashboard.fact.parent"),
                organisation.parent_name ? organisation.parent_name + waiting : t("core.state.independent"),
                false,
              ],
              ["violet", <LogOut key="i" />, t("core.dashboard.fact.join"), t(joinPolicyFact(organisation.join_policy, true)), false],
            ] as [Tone, React.ReactNode, string, string, boolean][]
          ).map(([tone, icon, label, value, mono]) => (
            <div
              key={label}
              className={cn(
                "flex min-w-0 items-center gap-[11px] rounded-[14px] border border-[var(--tone-line)] bg-[var(--tone-soft)] px-3 py-[11px]",
                `tone-${tone}`,
              )}
            >
              <span
                aria-hidden
                className="grid size-[30px] shrink-0 place-items-center rounded-[9px] border border-[var(--tone-line)] bg-surface text-[var(--tone-fg)] [&>svg]:size-[15px]"
              >
                {icon}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <dt className="org-faint text-[11px] font-bold">{label}</dt>
                <dd className={cn("m-0 truncate text-sm font-bold text-foreground", mono && "font-mono")}>{value}</dd>
              </span>
            </div>
          ))}
        </dl>
      ) : (
        <dl className="grid grid-cols-1 overflow-hidden rounded-2xl border border-line sm:grid-cols-2">
          {(
            [
              [t("core.dashboard.fact.reg_no"), organisation.registration_number],
              [t("core.dashboard.fact.tax_no"), organisation.tax_number],
              [t("core.dashboard.fact.address"), address],
              [t("core.dashboard.fact.contact"), contact],
              [t("core.dashboard.fact.legal_name"), organisation.legal_name],
              [t("core.dashboard.fact.join"), t(joinPolicyFact(organisation.join_policy))],
            ] as [string, string][]
          ).map(([label, value]) => (
            <div
              key={label}
              className="flex flex-col gap-[3px] border-line px-3.5 py-3 not-last:border-b sm:odd:border-r sm:[&:nth-last-child(2)]:border-b-0"
            >
              <dt className="org-faint text-[11px] font-bold">{label}</dt>
              <dd className={cn("m-0 text-sm", value ? "font-bold text-foreground" : "org-ghost font-semibold")}>
                {value || t("core.dashboard.fact.none")}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-auto grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onProfile}
          className="motion-press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-sm font-bold text-on-accent [&>svg]:size-4"
        >
          <Pencil />
          {complete ? t("core.dashboard.profile") : t("core.dashboard.edit_profile")}
        </button>
        {isAdmin ? (
          <QuietButton href="/apps" icon={<Store />}>
            {t("web.menu.app_store")}
          </QuietButton>
        ) : null}
        {canAccess ? (
          <QuietButton href="/settings/access" icon={<ShieldCheck />}>
            {t("core.dashboard.access")}
          </QuietButton>
        ) : null}
      </div>
    </section>
  );
}

function QuietButton({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="motion-press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-background-muted text-sm font-bold text-foreground hover:bg-surface-hover [&>svg]:size-4"
    >
      {icon}
      {children}
    </Link>
  );
}

function Registered({ registered }: { registered: boolean }) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[var(--tone-soft)] font-bold text-[var(--tone-ink)]",
        registered ? "tone-teal" : "tone-amber",
        "py-[5px] ps-2 pe-2.5 text-xs",
      )}
    >
      {registered ? (
        <BadgeCheck className="size-3.5" aria-hidden />
      ) : (
        <i aria-hidden className="size-1.5 rounded-full bg-[var(--tone-fg)]" />
      )}
      {registered ? t("core.dashboard.registered") : t("core.dashboard.unregistered")}
    </span>
  );
}

type Cta = { label: string; href?: string; onClick?: () => void };

/** A new organisation's figure: on its tone's wash, a bar, a note and what to do. */
// A bar only where a whole exists: the profile has nine fields, members and
// apps have no "full", and a bar for them would be a target made up here.
function Starting({
  tone,
  icon,
  label,
  value,
  unit,
  bar,
  note,
  cta,
}: {
  tone: Tone;
  icon: React.ReactNode;
  label: string;
  value: number;
  unit: string;
  bar?: number;
  note: string;
  cta?: Cta;
}) {
  return (
    <section
      className={cn("flex min-h-44 flex-col gap-3 rounded-3xl border border-[var(--tone-line)] bg-[var(--tone-soft)] p-5", `tone-${tone}`)}
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-surface text-[var(--tone-fg)] [&>svg]:size-4">
          {icon}
        </span>
        <b className="text-sm text-foreground">{label}</b>
      </span>
      <span className="flex items-baseline gap-2">
        <b className="tabular text-[40px] leading-none tracking-[-0.04em] text-foreground">{value}</b>
        <span className="org-faint text-sm font-semibold">{unit}</span>
      </span>
      {bar !== undefined ? (
        <span className="h-1.5 overflow-hidden rounded-full bg-surface" role="presentation">
          <span className="block h-full rounded-full bg-[var(--tone-fg)]" style={{ width: `${bar}%` }} />
        </span>
      ) : null}
      <span className="mt-auto flex items-center justify-between gap-2">
        <span className="text-xs text-subtle">{note}</span>
        {cta ? (
          <Go href={cta.href} onClick={cta.onClick} className="text-xs font-extrabold whitespace-nowrap text-[var(--tone-ink)]">
            {cta.label}
          </Go>
        ) : null}
      </span>
    </section>
  );
}

/** An active organisation's figure: white, its tone in the hairline, and who or what it counts. */
function Figure({
  tone,
  icon,
  label,
  value,
  unit,
  cta,
  children,
}: {
  tone: Tone;
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  unit: string;
  cta?: Cta;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn("flex min-h-[196px] flex-col gap-3.5 rounded-3xl border border-[var(--tone-line)] bg-surface p-5", `tone-${tone}`)}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="grid size-[34px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4"
          >
            {icon}
          </span>
          <b className="text-sm text-foreground">{label}</b>
        </span>
        {cta ? (
          <Go href={cta.href} onClick={cta.onClick} className="text-xs font-extrabold whitespace-nowrap text-[var(--tone-ink)]">
            {cta.label}
          </Go>
        ) : null}
      </span>
      <span className="flex items-baseline gap-2">
        <b className="tabular text-[44px] leading-none tracking-[-0.045em] text-foreground">{value}</b>
        <span className="org-faint text-sm font-semibold">{unit}</span>
      </span>
      <span className="mt-auto">{children}</span>
    </section>
  );
}

function More({ n, round }: { n: number; round?: boolean }) {
  if (n <= 0) return null;
  return (
    <span
      className={cn(
        "flex h-[34px] items-center bg-surface font-mono text-xs font-bold text-muted",
        round ? "ms-0.5 rounded-full ps-4 pe-3" : "rounded-[10px] px-2.5",
      )}
    >
      +{n}
    </span>
  );
}

/** The first members' initials, overlapping, and how many more. */
function Faces({ names, total }: { names: string[]; total: number }) {
  const shown = names.slice(0, SHOWN);
  return (
    <span className="flex items-center">
      {shown.map((name, index) => (
        <span
          key={`${name}-${index}`}
          title={name}
          className="initials -me-[9px] grid size-[34px] place-items-center border-[2.5px]! border-surface! text-[11px]"
        >
          {initialsOf(name)}
        </span>
      ))}
      <More n={total - shown.length} round />
    </span>
  );
}

/** The installed apps' icons on their tone, and how many more. */
function AppTiles({ apps, total }: { apps: { id: string; name: string; icon: string }[]; total: number }) {
  const shown = apps.slice(0, SHOWN);
  return (
    <span className="flex items-center gap-1.5">
      {shown.map((app, index) => (
        <span
          key={app.id}
          title={app.name}
          className={cn(
            "grid size-[34px] place-items-center rounded-[10px] border border-[var(--tone-line)] bg-[var(--tone-soft)] text-[var(--tone-fg)]",
            `tone-${(["blue", "teal", "sky", "violet", "amber"] as Tone[])[index % 5]}`,
          )}
        >
          <MenuIcon name={app.icon} className="size-4" />
        </span>
      ))}
      <More n={Math.max(0, total - shown.length)} />
    </span>
  );
}

/** The week's count, on the brand colour. */
function Week({ count, active, onActivity }: { count: number; active: boolean; onActivity: () => void }) {
  const { t } = useI18n();
  return (
    <section className="flex min-h-44 flex-col gap-3 rounded-3xl bg-accent p-5 text-on-accent xl:min-h-[196px]">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-white/[0.18] [&>svg]:size-4">
            <Activity />
          </span>
          <b className="text-sm">{t("core.dashboard.week")}</b>
        </span>
        {active ? (
          <button type="button" onClick={onActivity} className="text-xs font-extrabold">
            {t("core.dashboard.cta.activity")}
          </button>
        ) : null}
      </span>
      <span className="flex items-baseline gap-2">
        <b className={cn("tabular leading-none", active ? "text-[44px] tracking-[-0.045em]" : "text-[40px] tracking-[-0.04em]")}>{count}</b>
        <span className="text-sm font-semibold text-white/75">{t("core.dashboard.unit.actions")}</span>
      </span>
      {active ? (
        <span className="mt-auto flex flex-col gap-2">
          <span className="self-start rounded-full bg-white/[0.16] px-2.5 py-[5px] font-mono text-xs font-bold">
            {t("core.dashboard.week_per_day", { n: Math.round(count / 7) })}
          </span>
          <span className="text-xs leading-[1.45] text-white/[0.82]">{t("core.dashboard.week_note_active")}</span>
        </span>
      ) : (
        <>
          <span className="text-xs leading-[1.45] text-white/[0.82]">{t("core.dashboard.week_note")}</span>
          <button type="button" onClick={onActivity} className="mt-auto self-start text-xs font-extrabold">
            {t("core.dashboard.cta.activity")}
          </button>
        </>
      )}
    </section>
  );
}

/** The latest five, in the activity tab's rows; for anyone else, why not. */
function Recent({ data, onAll }: { data: Dashboard; onAll: () => void }) {
  const { t } = useI18n();
  const rows = data.activity.slice(0, 5);
  return (
    <section className="flex flex-col overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="tone-red grid size-[34px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-ink)] [&>svg]:size-4"
          >
            <Activity />
          </span>
          <h2 className="text-base font-bold text-foreground">{t("core.dashboard.recent")}</h2>
          {data.can_read_activity && data.activity.length ? (
            <span className="rounded-full bg-background-muted px-2 py-0.5 font-mono text-[11px] font-bold text-muted">
              {data.activity.length}
            </span>
          ) : null}
        </span>
        {data.can_read_activity ? (
          data.activity.length > rows.length ? (
            <SoftPill onClick={onAll}>{t("core.dashboard.cta.all")}</SoftPill>
          ) : null
        ) : (
          <span className="org-faint text-xs font-bold">{t("core.dashboard.admin_badge")}</span>
        )}
      </div>
      {!data.can_read_activity ? (
        <Locked />
      ) : rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-subtle">{t("core.dashboard.no_activity")}</p>
      ) : (
        <ul className="flex flex-1 flex-col">
          {rows.map((entry, index) => (
            <li
              key={entry.id}
              className={cn(
                "grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3.5 px-5 py-3 sm:grid-cols-[40px_minmax(0,1fr)_170px_110px]",
                index > 0 && "border-t border-line",
              )}
            >
              <Glyph action={entry.action} />
              <What entry={entry} />
              <span>
                <Who user={entry.user} />
              </span>
              <span className="text-end text-xs font-semibold text-subtle">{ago(entry.created_at, t)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SoftPill({ onClick, children }: { onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="motion-press inline-flex h-9 shrink-0 items-center rounded-full bg-accent-soft px-4 text-sm font-bold whitespace-nowrap text-accent-subtle-foreground"
    >
      {children}
    </button>
  );
}

/** Shaped like the cards it stands in for, so nothing jumps when they arrive. */
function Loading() {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" role="status" aria-label={t("base.message.loading")}>
      <Skeleton className="col-span-2 h-[26px] w-[55%] rounded-lg xl:col-span-4" />
      <Skeleton className="col-span-2 h-[150px] rounded-[20px] xl:row-span-2 xl:h-auto" />
      <Skeleton className="h-24 rounded-[20px] xl:h-[176px]" />
      <Skeleton className="h-24 rounded-[20px] xl:h-[176px]" />
      <Skeleton className="h-24 rounded-[20px] xl:h-[176px]" />
      <Skeleton className="h-24 rounded-[20px] xl:h-[176px]" />
      <Skeleton className="col-span-2 h-[120px] rounded-[20px] xl:col-span-4" />
    </div>
  );
}

function Failure({ detail, onRetry }: { detail: string; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex min-h-[400px] items-center justify-center rounded-3xl border border-line p-5">
      <div className="flex max-w-[300px] flex-col items-center gap-3 text-center">
        <span
          aria-hidden
          className="tone-red grid size-14 place-items-center rounded-[18px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-6"
        >
          <AlertTriangle />
        </span>
        <b className="text-base text-foreground">{t("core.dashboard.error_t")}</b>
        <span className="text-sm leading-[1.55] text-subtle">{t("core.dashboard.error_d")}</span>
        <button
          type="button"
          onClick={onRetry}
          className="motion-press inline-flex h-10 items-center gap-2 rounded-full bg-accent px-[18px] text-sm font-bold text-on-accent [&>svg]:size-3.5"
        >
          <RefreshCw />
          {t("base.action.retry")}
        </button>
        <span className="org-faint font-mono text-[11px] font-semibold">{detail}</span>
      </div>
    </div>
  );
}
