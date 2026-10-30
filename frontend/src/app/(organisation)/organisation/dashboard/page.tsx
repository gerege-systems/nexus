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

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Building2,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileText,
  GitBranch,
  Hash,
  LayoutGrid,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import OrganisationProfile from "@/features/organisation/organisation-profile";
import { initialsOf } from "@/shell/user-menu";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { auditAction, auditTarget } from "@/features/console/audit-action";
import { TIME_ZONE, dayKey, formatDay, formatTime, weekdayOf } from "@/shared/datetime";
import { MenuIcon } from "@/shell/icons";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { KIND_TONE, activityKind, isNegative, profileCompleteness, type ActivityKind, type Organisation } from "@/shared/org-profile";
import type { Tone } from "@/shared/tones";
import { useDashboardDesign } from "@/shell/theme";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;
type Entry = Dashboard["activity"][number];
type Translate = ReturnType<typeof useI18n>["t"];

const TABS = ["overview", "activity", "profile"] as const;
type Tab = (typeof TABS)[number];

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
  const design = useDashboardDesign();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [data, setData] = useState<Dashboard | null>(null);
  const [faces, setFaces] = useState<string[]>([]);
  const [apps, setApps] = useState<{ id: string; name: string; icon: string }[]>([]);
  const [failure, setFailure] = useState("");
  // The tab is the address's (?tab=), so the shell's panel lists the three
  // under Хянах самбар and marks the one that is open, and a link can name one.
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const tab: Tab = asked && (TABS as readonly string[]).includes(asked) ? (asked as Tab) : "overview";
  const setTab = useCallback((next: Tab) => router.replace(next === "overview" ? "?" : `?tab=${next}`, { scroll: false }), [router]);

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
  const firstName = (me?.name || "").split(/\s+/)[0];
  const last = data.activity[0];

  // The 2026-10 design: no tab bar — the shell's panel lists the three parts
  // under Хянах самбар, and ?tab= opens the activity or the profile on its own.
  if (design === "v2") {
    return (
      <div className="w-full space-y-[22px]">
        {tab === "overview" ? (
          <OverviewV2
            organisation={organisation}
            data={data}
            name={name}
            profile={profile}
            steps={steps}
            settled={settled}
            greeting={firstName ? t(greet, { name: firstName }) : ""}
            status={
              last
                ? t("core.dashboard.status", { when: ago(last.created_at, t), members: data.members, apps: data.apps })
                : t("core.dashboard.lede")
            }
            faces={faces}
            apps={apps}
            isAdmin={isAdmin}
            canAccess={canAccess}
            setTab={setTab}
          />
        ) : (
          <>
            <SoftPill onClick={() => setTab("overview")}>{t("home.back")}</SoftPill>
            {tab === "activity" ? <ActivityTab data={data} /> : <OrganisationProfile />}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          {firstName ? <p className="text-sm font-semibold text-subtle">{t(greet, { name: firstName })}</p> : null}
          <h1 className="truncate text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">{name}</h1>
          {settled && last ? (
            <p className="flex items-center gap-2 text-sm text-subtle">
              <i aria-hidden className="size-[7px] rounded-full bg-[#0f9e8a]" />
              {t("core.dashboard.status", { when: ago(last.created_at, t), members: data.members, apps: data.apps })}
            </p>
          ) : (
            <p className="text-sm text-subtle">{t("core.dashboard.lede")}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:hidden">
          {canAccess ? (
            <Link
              href="/settings/access"
              className="motion-press inline-flex h-[42px] items-center gap-2 rounded-full border border-[#dce2ef] bg-surface px-4 text-sm font-bold text-foreground hover:bg-surface-hover dark:border-line-strong [&>svg]:size-4"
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
          className="flex h-auto! w-max gap-1 rounded-full! border border-line bg-surface! p-1! shadow-none! max-sm:w-full"
        >
          {TABS.map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              className="org-tab motion-press after:hidden! h-9! rounded-full! px-[18px]! text-sm! font-semibold text-muted shadow-none! max-sm:h-9! justify-center max-sm:flex-1 max-sm:px-2! max-sm:text-sm!"
            >
              {/* The organisation's profile tab, «Профайл». */}
              {value === "profile" ? t("core.dashboard.profile") : t(`home.tab.${value}`)}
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
                  cta={canAccess ? { label: t("core.dashboard.cta.access"), href: "/settings/access" } : undefined}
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
                    <span className="text-xs text-subtle max-md:hidden">{t("core.dashboard.note.printed")}</span>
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
                  cta={canAccess ? { label: t("core.dashboard.cta.invite"), href: "/settings/access" } : undefined}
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

        <TabsContent value="profile" className="motion-tab mt-5">
          <OrganisationProfile />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/**
 * The overview in the 2026-10 «багангүй» design: the mark and name, the setup
 * as one band of steps, four calm figures, the trail as a filtered table
 * beside the join requests and the organisation's facts.
 */
function OverviewV2({
  organisation,
  data,
  name,
  profile,
  steps,
  settled,
  greeting,
  status,
  faces,
  apps,
  isAdmin,
  canAccess,
  setTab,
}: {
  organisation: Organisation;
  data: Dashboard;
  name: string;
  profile: ReturnType<typeof profileCompleteness>;
  steps: Step[];
  settled: boolean;
  greeting: string;
  status: string;
  faces: string[];
  apps: { id: string; name: string; icon: string }[];
  isAdmin: boolean;
  canAccess: boolean;
  setTab: (tab: Tab) => void;
}) {
  const { t } = useI18n();
  const registered = Boolean(organisation.registration_number);
  // Who is waiting at the door: the same queue the access screen decides.
  const [requests, setRequests] = useState<{ id: string; name: string; email: string; created_at: string }[]>([]);
  const readRequests = useCallback(() => {
    if (canAccess)
      void api
        .getJoinRequests?.()
        .then((r) => setRequests(r.requests || []))
        .catch(() => {});
  }, [canAccess]);
  useEffect(readRequests, [readRequests]);
  const decide = (id: string, accept: boolean) =>
    void api
      .decideJoinRequest(id, accept)
      .then(readRequests)
      .catch(() => {});
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const counts = useMemo(() => {
    const found: Partial<Record<ActivityKind, number>> = {};
    for (const entry of data.activity) found[activityKind(entry.action)] = (found[activityKind(entry.action)] ?? 0) + 1;
    return found;
  }, [data.activity]);
  // The week, day by day, from the trail the dashboard already carries.
  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => dayKey(new Date(Date.now() - (6 - i) * 864e5)));
    const n = days.map((day) => data.activity.filter((entry) => dayKey(entry.created_at) === day).length);
    const top = Math.max(1, ...n);
    return n.map((v) => Math.max(18, Math.round((v / top) * 100)));
  }, [data.activity]);
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  const missing = profile.items.filter((item) => !item.done);
  const address = [organisation.province, organisation.district, organisation.khoroo, organisation.address_line].filter(Boolean).join(", ");
  const contact = [organisation.phone, organisation.email].filter(Boolean).join(" · ");
  const today = dayKey(new Date()),
    yesterday = dayKey(new Date(Date.now() - 864e5));
  const when = (at: string) =>
    dayKey(at) === today ? formatTime(at) : dayKey(at) === yesterday ? t("core.dashboard.yesterday") : formatDay(at);
  const shown = data.activity.filter((entry) => kind === "all" || activityKind(entry.action) === kind).slice(0, 6);

  const card = "flex min-w-0 flex-col rounded-2xl border border-line bg-surface";
  const cardHead = "flex min-h-[60px] items-center gap-2 px-5";
  const link = "ms-auto rounded-md px-1.5 py-1 text-[13px] font-semibold text-accent hover:bg-accent-soft";
  const btn = (primary?: boolean) =>
    cn(
      "motion-press inline-flex h-10 shrink-0 items-center rounded-[10px] border px-4 text-[13px] font-semibold whitespace-nowrap",
      primary
        ? "border-accent bg-accent text-on-accent hover:bg-accent-hover"
        : "border-line-strong bg-surface text-foreground hover:bg-background",
    );
  const kpi =
    "flex min-h-[150px] flex-col gap-2.5 rounded-2xl border border-line bg-surface p-5 text-start text-foreground hover:border-line-strong";
  const kpiHead = (label: string, cta: string) => (
    <span className="flex items-center justify-between gap-2 text-[13px] font-semibold">
      <span>{label}</span>
      {cta ? <span className="text-xs font-semibold text-accent">{cta}</span> : null}
    </span>
  );
  const chip = (on: boolean) =>
    cn(
      "inline-flex h-8 items-center rounded-[10px] border px-3 text-[13px] font-semibold",
      on ? "border-accent bg-accent-soft text-accent-subtle-foreground" : "border-line text-muted hover:bg-background",
    );

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={() => setTab("profile")}
            aria-label={t("core.dashboard.edit_profile")}
            className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-lg font-bold text-accent-subtle-foreground"
          >
            {organisation.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- the organisation's own logo URL
              <img src={organisation.logo_url} alt="" className="size-full rounded-[inherit] object-cover" />
            ) : (
              <span aria-hidden>{initialsOf(name)}</span>
            )}
          </button>
          <div className="flex min-w-0 flex-col gap-1">
            {greeting ? <span className="text-[13px] text-subtle">{greeting}</span> : null}
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="m-0 truncate text-[26px] leading-[1.15] font-bold tracking-[-0.025em] text-foreground">{name}</h1>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-[var(--tone-ink)] bg-[var(--tone-soft)]",
                  registered ? "tone-teal" : "tone-amber",
                )}
              >
                {registered ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
                {registered ? t("core.dashboard.v2.registered") : t("core.dashboard.unregistered")}
              </span>
            </div>
            <span className="flex items-center gap-1.5 text-[13px] text-subtle">
              <i aria-hidden className="tone-teal size-[7px] rounded-full bg-[var(--tone-fg)]" />
              {status}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAccess ? (
            <Link href="/settings/access" className={btn()}>
              {t("core.dashboard.invite")}
            </Link>
          ) : null}
          {isAdmin ? (
            <Link href="/apps" className={btn(true)}>
              {t("core.dashboard.v2.install_app")}
            </Link>
          ) : null}
        </div>
      </header>

      {isAdmin && !settled ? (
        <section
          aria-label={t("core.dashboard.setup.title")}
          className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4"
        >
          <div className="flex w-[180px] shrink-0 flex-col gap-2">
            <b className="text-sm text-foreground">{t("core.dashboard.v2.setup", { done, total: steps.length })}</b>
            <span className="h-1.5 overflow-hidden rounded-full bg-background-muted">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
            </span>
          </div>
          <ol className="m-0 flex flex-1 list-none flex-wrap gap-2 p-0">
            {steps.map((step) => (
              <li
                key={step.title}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold",
                  step.done
                    ? "tone-teal bg-[var(--tone-soft)] text-[var(--tone-ink)]"
                    : step === next
                      ? "tone-amber bg-[var(--tone-soft)] text-[var(--tone-ink)]"
                      : "bg-background-muted text-muted",
                )}
              >
                {step.done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
                {t(step.title)}
                {step === next ? ` · ${step.meta}` : ""}
              </li>
            ))}
          </ol>
          {next ? (
            <Go href={next.href} onClick={next.onClick} className={btn(true)}>
              {next.cta.replace(/\s*→$/, "")}
            </Go>
          ) : null}
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Go href={canAccess ? "/settings/access" : undefined} className={kpi}>
          {kpiHead(t("core.dashboard.members"), canAccess ? t("core.dashboard.cta.access") : "")}
          <span className="text-[13px] text-subtle">
            <b className="tabular text-foreground">{data.members}</b> {t("core.dashboard.unit.people")}
          </span>
          <span className="mt-auto flex items-center max-md:hidden">
            {faces.slice(0, 4).map((face, i) => (
              <span
                key={`${face}-${i}`}
                title={face}
                className="initials -me-1.5 grid size-7 place-items-center border-2! border-surface! text-[10px]"
              >
                {initialsOf(face)}
              </span>
            ))}
            {data.members > Math.min(4, faces.length) ? (
              <span className="ms-3 text-xs font-semibold text-subtle">+{data.members - Math.min(4, faces.length)}</span>
            ) : null}
          </span>
        </Go>
        <Go href={isAdmin ? "/apps" : undefined} className={kpi}>
          {kpiHead(t("core.dashboard.apps"), isAdmin ? t("core.dashboard.cta.manage") : "")}
          <span className="text-[13px] text-subtle">
            <b className="tabular text-foreground">{data.apps}</b> {t("core.dashboard.unit.installed")}
          </span>
          <span className="mt-auto flex flex-wrap items-center gap-1.5 max-md:hidden">
            {apps.slice(0, 3).map((app) => (
              <span key={app.id} className="max-w-24 truncate rounded-md bg-background-muted px-2 py-1 text-xs font-semibold text-muted">
                {app.name}
              </span>
            ))}
            {apps.length > 3 ? <span className="text-xs font-semibold text-subtle">+{apps.length - 3}</span> : null}
          </span>
        </Go>
        <Go onClick={() => setTab("profile")} className={kpi}>
          {kpiHead(t("core.dashboard.profile"), t("core.dashboard.cta.fill"))}
          <span className="flex items-baseline gap-1.5">
            <b className="tabular text-[36px] leading-none font-bold tracking-[-0.03em]">{profile.filled}</b>
            <span className="text-[13px] text-subtle">
              / {profile.total} {t("core.dashboard.unit.fields")}
            </span>
          </span>
          <span
            className="tone-teal mt-auto grid gap-1"
            style={{ gridTemplateColumns: `repeat(${profile.total}, minmax(0, 1fr))` }}
            role="presentation"
          >
            {profile.items.map((item) => (
              <i key={item.id} className={cn("h-1.5 rounded-full", item.done ? "bg-[var(--tone-fg)]" : "bg-background-muted")} />
            ))}
          </span>
          {missing.length ? (
            <span className="tone-amber truncate text-xs text-[var(--tone-ink)] max-md:hidden">
              {t("core.dashboard.v2.missing_list", { list: missing.map((item) => t(item.label)).join(", ") })}
            </span>
          ) : null}
        </Go>
        <Go onClick={() => setTab("activity")} className={kpi}>
          {kpiHead(t("core.dashboard.week"), t("core.dashboard.cta.activity"))}
          <span className="text-[13px] text-subtle">
            <b className="tabular text-foreground">{data.actions_last_7_days}</b>{" "}
            {t("core.dashboard.week_per_day", { n: Math.round(data.actions_last_7_days / 7) })}
          </span>
          <span aria-hidden className="mt-auto flex h-9 items-end gap-1.5">
            {week.map((height, i) => (
              <i
                key={i}
                className={cn("flex-1 rounded-[3px]", i === 6 ? "bg-accent" : "bg-accent-soft")}
                style={{ height: `${height}%` }}
              />
            ))}
          </span>
        </Go>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={card} aria-labelledby="org-trail">
          <div className={cardHead}>
            <h2 id="org-trail" className="m-0 text-[15px] font-bold text-foreground">
              {t("core.dashboard.recent")}
            </h2>
            {data.can_read_activity ? (
              <span className="rounded-full bg-background-muted px-2 py-px text-xs font-semibold text-subtle">{data.activity.length}</span>
            ) : null}
            {data.can_read_activity && data.activity.length ? (
              <button type="button" onClick={() => setTab("activity")} className={link}>
                {t("core.dashboard.cta.all").replace(/\s*→$/, "")}
              </button>
            ) : null}
          </div>
          {!data.can_read_activity ? (
            <Locked />
          ) : data.activity.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-subtle">{t("core.dashboard.no_activity")}</p>
          ) : (
            <>
              <div role="group" aria-label={t("core.dashboard.recent")} className="flex flex-wrap gap-2 px-5 pb-4">
                <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} className={chip(kind === "all")}>
                  {t("core.dashboard.kind.all")} {data.activity.length}
                </button>
                {KINDS.filter((k) => counts[k]).map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
                    {t(`core.dashboard.kind.${k}`)} {counts[k]}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_180px_80px] gap-3 border-y border-line bg-background-subtle px-5 py-2.5 text-[11px] font-bold tracking-[0.06em] text-subtle uppercase max-sm:grid-cols-[minmax(0,1fr)_80px]">
                <span>{t("core.dashboard.v2.col_action")}</span>
                <span className="max-sm:hidden">{t("core.dashboard.v2.col_who")}</span>
                <span className="text-end">{t("core.dashboard.v2.col_when")}</span>
              </div>
              <ul className="m-0 list-none p-0">
                {shown.map((entry, i) => (
                  <li
                    key={entry.id}
                    className={cn(
                      "grid min-h-14 grid-cols-[minmax(0,1fr)_180px_80px] items-center gap-3 px-5 py-2.5 max-sm:grid-cols-[minmax(0,1fr)_80px]",
                      i > 0 && "border-t border-line",
                    )}
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <b className="truncate text-sm font-semibold text-foreground">{auditAction(entry.action, t)}</b>
                      <span className="truncate text-xs text-subtle">
                        {[auditTarget(entry, t), t(`core.dashboard.kind.${activityKind(entry.action)}`)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="max-sm:hidden">
                      <Who user={entry.user} />
                    </span>
                    <span className="text-end text-[13px] font-medium text-subtle">{when(entry.created_at)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <div className="flex flex-col gap-5">
          {canAccess && requests.length ? (
            <section className={card}>
              <div className={cardHead}>
                <h2 className="m-0 flex items-center gap-2 text-[15px] font-bold text-foreground">
                  {t("core.dashboard.v2.requests")}
                  <span className="rounded-full bg-accent px-2 py-px text-xs font-semibold text-on-accent">{requests.length}</span>
                </h2>
                <Link href="/settings/access" className={link}>
                  {t("home.v2.all")}
                </Link>
              </div>
              {requests.slice(0, 4).map((request) => (
                <div key={request.id} className="flex items-center gap-3 border-t border-line px-5 py-3">
                  <span
                    aria-hidden
                    className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-background-muted text-xs font-bold text-muted"
                  >
                    {initialsOf(request.name || request.email)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="truncate text-sm font-semibold text-foreground">{request.name || request.email}</b>
                    <span className="truncate text-xs text-subtle">{ago(request.created_at, t)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => decide(request.id, false)}
                    className="h-8 shrink-0 rounded-lg border border-line-strong px-2.5 text-xs font-semibold text-foreground hover:bg-background"
                  >
                    {t("core.dashboard.v2.decline")}
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(request.id, true)}
                    className="h-8 shrink-0 rounded-lg bg-accent px-2.5 text-xs font-semibold text-on-accent hover:bg-accent-hover"
                  >
                    {t("core.dashboard.v2.approve")}
                  </button>
                </div>
              ))}
            </section>
          ) : null}
          <section className={card}>
            <div className={cardHead}>
              <h2 className="m-0 text-[15px] font-bold text-foreground">{t("core.dashboard.v2.facts")}</h2>
              <button type="button" onClick={() => setTab("profile")} className={link}>
                {t("core.dashboard.v2.edit")}
              </button>
            </div>
            <dl className="m-0 px-5 pb-3">
              {(
                [
                  [t("core.dashboard.fact.legal_name"), organisation.legal_name, false],
                  [t("core.dashboard.fact.reg_no"), organisation.registration_number, true],
                  [t("core.dashboard.fact.tax_no"), organisation.tax_number, true],
                  [t("core.dashboard.fact.address"), address, false],
                  [t("core.dashboard.fact.contact_t"), contact, false],
                  [
                    t("core.dashboard.fact.join"),
                    organisation.join_policy === "open" ? t("core.dashboard.fact.join_open") : t("core.dashboard.fact.join_on_request"),
                    false,
                  ],
                  [t("core.dashboard.v2.tz_currency"), [organisation.timezone, organisation.currency].filter(Boolean).join(" · "), false],
                ] as [string, string, boolean][]
              ).map(([label, value, mono], i) => (
                <div key={label} className={cn("flex gap-3 py-2.5", i > 0 && "border-t border-line")}>
                  <dt className="w-[136px] shrink-0 text-[13px] text-subtle">{label}</dt>
                  <dd
                    className={cn(
                      "m-0 min-w-0 text-[13px] font-semibold",
                      value ? "text-foreground" : "tone-amber text-[var(--tone-ink)]",
                      mono && value && "font-mono",
                    )}
                  >
                    {value || t("core.dashboard.fact.none")}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}

/** "12 минутын өмнө": how long ago, the way the status line says it. */
function ago(at: string, t: Translate) {
  const minutes = Math.floor((Date.now() - new Date(at).getTime()) / 60000);
  if (minutes < 1) return t("core.dashboard.ago_now");
  if (minutes < 60) return t("core.dashboard.ago_min", { n: minutes });
  if (minutes < 24 * 60) return t("core.dashboard.ago_hour", { n: Math.floor(minutes / 60) });
  return formatDay(at);
}

type Step = {
  done: boolean;
  tone: Tone;
  title: TranslationKey;
  text: TranslationKey;
  meta: string;
  cta: string;
  href?: string;
  onClick?: () => void;
};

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
      href: "/settings/access",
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

/** A link or a button, whichever the target is. */
function Go({
  href,
  onClick,
  className,
  children,
}: {
  href?: string;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}

function Setup({ steps }: { steps: Step[] }) {
  const { t } = useI18n();
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  const bar = (
    <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#e6ebf7] dark:bg-background-muted max-md:h-1.5">
      <span className="block h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
    </span>
  );
  return (
    <>
      {/* A phone has room for the count and the next step only. */}
      <section className="tone-blue flex flex-col gap-2 rounded-[20px] border border-[var(--tone-line)] bg-surface p-3.5 md:hidden">
        <span className="flex justify-between">
          <b className="text-sm text-foreground">{t("core.dashboard.setup.short")}</b>
          <b className="font-mono text-[11px] text-[var(--tone-ink)]">
            {done} / {steps.length}
          </b>
        </span>
        {bar}
        {next ? (
          <span className="text-xs text-subtle">
            {t("core.dashboard.setup.next")}{" "}
            <Go href={next.href} onClick={next.onClick} className={cn("font-bold", `tone-${next.tone}`, "text-[var(--tone-ink)]")}>
              {t(next.title)} →
            </Go>
          </span>
        ) : null}
      </section>

      <section className="tone-blue grid items-center gap-6 rounded-3xl border border-[var(--tone-line)] bg-surface px-6 py-[22px] max-md:hidden lg:grid-cols-[280px_minmax(0,1fr)]">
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
              step.done ? "bg-[#f6fbf9] dark:bg-[var(--tone-soft)]" : "bg-surface",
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
  const joinOpen = organisation.join_policy === "open";
  const chips = [organisation.slug, organisation.timezone, organisation.currency].filter(Boolean);
  return (
    <section className="col-span-2 flex flex-col gap-5 rounded-3xl border border-line bg-surface p-6 max-md:gap-3 max-md:rounded-[20px] max-md:p-4 xl:row-span-2">
      <div className="flex items-center justify-between gap-3 max-md:hidden">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-background-muted text-muted [&>svg]:size-4">
            <Building2 />
          </span>
          <b className="text-sm text-foreground">{t("web.menu.organisation")}</b>
        </span>
        <Registered registered={registered} />
      </div>
      <div className="flex min-w-0 items-center gap-[18px] max-md:gap-3">
        <button
          type="button"
          onClick={onProfile}
          aria-label={t("core.dashboard.edit_profile")}
          className="initials relative grid size-[76px] shrink-0 place-items-center text-[28px] tracking-[-0.02em] max-md:size-[52px] max-md:text-lg"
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
              className="absolute -right-[5px] -bottom-[5px] grid size-[26px] place-items-center rounded-full border-[3px] border-surface bg-[#0f9e8a] text-white max-md:hidden [&>svg]:size-3"
            >
              <Check strokeWidth={3} />
            </span>
          ) : (
            <span
              aria-hidden
              className="absolute -right-1.5 -bottom-1.5 grid size-[26px] place-items-center rounded-full border border-[#dce5ff] bg-surface text-accent max-md:hidden dark:border-line [&>svg]:size-3.5"
            >
              <Plus />
            </span>
          )}
        </button>
        <div className="flex min-w-0 flex-col gap-1.5 max-md:gap-1">
          <p className="truncate text-[28px] leading-[1.05] font-extrabold tracking-[-0.035em] text-foreground max-md:text-lg">{name}</p>
          <span className="md:hidden">
            <Registered registered={registered} small />
          </span>
          {complete && organisation.legal_name ? (
            <p className="truncate text-sm font-semibold text-muted max-md:hidden">{organisation.legal_name}</p>
          ) : null}
          {chips.length ? (
            complete ? (
              <span className="flex flex-wrap gap-1.5 max-md:hidden">
                {chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-[7px] bg-[#f4f6fa] px-2 py-[3px] font-mono text-[11px] font-semibold text-subtle dark:bg-background-muted"
                  >
                    {chip}
                  </span>
                ))}
              </span>
            ) : (
              <p className="truncate font-mono text-sm font-semibold text-subtle max-md:hidden">{chips.join(" · ")}</p>
            )
          ) : null}
        </div>
      </div>

      {complete ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-md:hidden">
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
                organisation.parent_name || t("core.state.independent"),
                false,
              ],
              [
                "violet",
                <LogOut key="i" />,
                t("core.dashboard.fact.join"),
                joinOpen ? t("core.dashboard.fact.join_open_long") : t("core.dashboard.fact.join_on_request_long"),
                false,
              ],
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
        <dl className="grid grid-cols-1 overflow-hidden rounded-2xl border border-line sm:grid-cols-2 max-md:hidden">
          {(
            [
              [t("core.dashboard.fact.reg_no"), organisation.registration_number],
              [t("core.dashboard.fact.tax_no"), organisation.tax_number],
              [t("core.dashboard.fact.address"), address],
              [t("core.dashboard.fact.contact"), contact],
              [t("core.dashboard.fact.legal_name"), organisation.legal_name],
              [t("core.dashboard.fact.join"), joinOpen ? t("core.dashboard.fact.join_open") : t("core.dashboard.fact.join_on_request")],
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

      <div className="mt-auto grid grid-cols-3 gap-2 max-md:gap-1.5">
        <button
          type="button"
          onClick={onProfile}
          className="motion-press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-sm font-bold text-on-accent max-md:h-auto max-md:flex-col max-md:gap-1 max-md:rounded-[14px] max-md:px-1 max-md:py-2 max-md:text-[11px] [&>svg]:size-4"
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
      className="motion-press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-background-muted text-sm font-bold text-foreground hover:bg-surface-hover max-md:h-auto max-md:flex-col max-md:gap-1 max-md:rounded-[14px] max-md:px-1 max-md:py-2 max-md:text-[11px] [&>svg]:size-4"
    >
      {icon}
      {children}
    </Link>
  );
}

function Registered({ registered, small }: { registered: boolean; small?: boolean }) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[var(--tone-soft)] font-bold text-[var(--tone-ink)]",
        registered ? "tone-teal" : "tone-amber",
        small ? "px-2 py-[3px] text-[11px]" : "py-[5px] ps-2 pe-2.5 text-xs",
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
      className={cn(
        "flex min-h-44 flex-col gap-3 rounded-3xl border border-[var(--tone-line)] bg-[var(--tone-soft)] p-5 max-md:min-h-0 max-md:gap-1.5 max-md:rounded-[18px] max-md:p-3.5",
        `tone-${tone}`,
      )}
    >
      <span className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="grid size-[34px] place-items-center rounded-full bg-surface text-[var(--tone-fg)] max-md:hidden [&>svg]:size-4"
        >
          {icon}
        </span>
        <b className="text-sm text-foreground max-md:text-xs max-md:text-subtle">{label}</b>
      </span>
      <span className="flex items-baseline gap-2">
        <b className="tabular text-[40px] leading-none tracking-[-0.04em] text-foreground max-md:text-[28px]">{value}</b>
        <span className="org-faint text-sm font-semibold max-md:hidden">{unit}</span>
      </span>
      {bar !== undefined ? (
        <span className="h-1.5 overflow-hidden rounded-full bg-surface max-md:hidden" role="presentation">
          <span className="block h-full rounded-full bg-[var(--tone-fg)]" style={{ width: `${bar}%` }} />
        </span>
      ) : null}
      <span className="mt-auto flex items-center justify-between gap-2 max-md:hidden">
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
      className={cn(
        "flex min-h-[196px] flex-col gap-3.5 rounded-3xl border border-[var(--tone-line)] bg-surface p-5 max-md:min-h-0 max-md:gap-1.5 max-md:rounded-[18px] max-md:p-3.5",
        `tone-${tone}`,
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="grid size-[34px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] max-md:hidden [&>svg]:size-4"
          >
            {icon}
          </span>
          <b className="text-sm text-foreground max-md:text-xs max-md:text-subtle">{label}</b>
        </span>
        {cta ? (
          <Go
            href={cta.href}
            onClick={cta.onClick}
            className="text-xs font-extrabold whitespace-nowrap text-[var(--tone-ink)] max-md:hidden"
          >
            {cta.label}
          </Go>
        ) : null}
      </span>
      <span className="flex items-baseline gap-2">
        <b className="tabular text-[44px] leading-none tracking-[-0.045em] text-foreground max-md:text-[28px]">{value}</b>
        <span className="org-faint text-sm font-semibold max-md:hidden">{unit}</span>
      </span>
      <span className="mt-auto max-md:hidden">{children}</span>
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
    <section className="flex min-h-44 flex-col gap-3 rounded-3xl bg-accent p-5 text-on-accent max-md:min-h-0 max-md:gap-1.5 max-md:rounded-[18px] max-md:p-3.5 xl:min-h-[196px]">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-white/[0.18] max-md:hidden [&>svg]:size-4">
            <Activity />
          </span>
          <b className="text-sm max-md:text-xs max-md:text-white/80">{t("core.dashboard.week")}</b>
        </span>
        {active ? (
          <button type="button" onClick={onActivity} className="text-xs font-extrabold max-md:hidden">
            {t("core.dashboard.cta.activity")}
          </button>
        ) : null}
      </span>
      <span className="flex items-baseline gap-2">
        <b
          className={cn(
            "tabular leading-none max-md:text-[28px]",
            active ? "text-[44px] tracking-[-0.045em]" : "text-[40px] tracking-[-0.04em]",
          )}
        >
          {count}
        </b>
        <span className="text-sm font-semibold text-white/75 max-md:hidden">{t("core.dashboard.unit.actions")}</span>
      </span>
      {active ? (
        <span className="mt-auto flex flex-col gap-2 max-md:hidden">
          <span className="self-start rounded-full bg-white/[0.16] px-2.5 py-[5px] font-mono text-xs font-bold">
            {t("core.dashboard.week_per_day", { n: Math.round(count / 7) })}
          </span>
          <span className="text-xs leading-[1.45] text-white/[0.82]">{t("core.dashboard.week_note_active")}</span>
        </span>
      ) : (
        <>
          <span className="text-xs leading-[1.45] text-white/[0.82] max-md:hidden">{t("core.dashboard.week_note")}</span>
          <button type="button" onClick={onActivity} className="mt-auto self-start text-xs font-extrabold max-md:hidden">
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
              <span className="max-sm:hidden">
                <Who user={entry.user} />
              </span>
              <span className="text-end text-xs font-semibold text-subtle max-sm:col-start-2 max-sm:text-start">
                {ago(entry.created_at, t)}
              </span>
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

const toneOf = (action: string): Tone => (isNegative(action) ? "red" : KIND_TONE[activityKind(action)]);

/** An action's mark: its kind's icon on its kind's wash, a cross where something was taken away. */
function Glyph({ action }: { action: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[18px]",
        `tone-${toneOf(action)}`,
      )}
    >
      {isNegative(action) ? <X /> : KIND_ICON[activityKind(action)]}
    </span>
  );
}

/** What happened, and to what, with the kind as a tag. */
function What({ entry }: { entry: Entry }) {
  const { t } = useI18n();
  const kind = activityKind(entry.action);
  return (
    <span className={cn("flex min-w-0 flex-col gap-0.5", `tone-${toneOf(entry.action)}`)}>
      <b className="truncate text-sm text-foreground">{auditAction(entry.action, t)}</b>
      <span className="flex min-w-0 items-center gap-2 text-xs text-subtle">
        <span className="truncate">{auditTarget(entry, t) || "—"}</span>
        <span className="shrink-0 rounded-md bg-[var(--tone-soft)] px-[7px] py-px text-[11px] font-bold text-[var(--tone-ink)]">
          {t(`core.dashboard.kind.${kind}`)}
        </span>
      </span>
    </span>
  );
}

function Who({ user }: { user: string }) {
  if (!user) return <span className="text-subtle">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
      <span aria-hidden className="initials grid size-7 shrink-0 place-items-center text-[11px]">
        {initialsOf(user)}
      </span>
      <span className="truncate">{user}</span>
    </span>
  );
}

function Locked() {
  const { t } = useI18n();
  return (
    <div className="org-locked flex flex-1 flex-col items-center justify-center gap-2.5 px-6 py-9 text-center">
      <span
        aria-hidden
        className="tone-violet grid size-[52px] place-items-center rounded-2xl bg-[var(--tone-soft)] text-[var(--tone-ink)] [&>svg]:size-5.5"
      >
        <ShieldCheck />
      </span>
      <b className="text-sm text-foreground">{t("core.dashboard.locked_t")}</b>
      <p className="max-w-[420px] text-sm leading-[1.55] text-subtle">{t("core.dashboard.locked_d")}</p>
    </div>
  );
}

const KINDS: ActivityKind[] = ["app", "members", "access", "profile", "auth"];
const KIND_ICON: Record<ActivityKind, React.ReactNode> = {
  app: <LayoutGrid />,
  members: <UserPlus />,
  access: <ShieldCheck />,
  profile: <Pencil />,
  auth: <LogIn />,
  other: <Activity />,
};

/** The trail: chips by kind with their counts, a search, the days, and each row's details on a click. */
function ActivityTab({ data }: { data: Dashboard }) {
  const { t, locale } = useI18n();
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const counts = useMemo(() => {
    const found: Partial<Record<ActivityKind, number>> = {};
    for (const entry of data.activity) found[activityKind(entry.action)] = (found[activityKind(entry.action)] ?? 0) + 1;
    return found;
  }, [data.activity]);

  const days = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const shown = data.activity.filter(
      (entry) =>
        (kind === "all" || activityKind(entry.action) === kind) &&
        (!needle ||
          [auditAction(entry.action, t), auditTarget(entry, t), entry.user, entry.action].some((v) => v?.toLowerCase().includes(needle))),
    );
    const groups: { day: string; at: string; entries: Entry[] }[] = [];
    for (const entry of shown) {
      const day = dayKey(entry.created_at);
      if (groups.at(-1)?.day === day) groups.at(-1)!.entries.push(entry);
      else groups.push({ day, at: entry.created_at, entries: [entry] });
    }
    return { groups, count: shown.length };
  }, [data.activity, kind, query, t]);

  if (!data.can_read_activity) {
    return (
      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        <Locked />
      </section>
    );
  }

  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 864e5));
  const weekday = (at: string) => weekdayOf(at, locale);
  const chip = (value: ActivityKind | "all", label: string, n: number) => {
    const on = kind === value;
    return (
      <button
        key={value}
        type="button"
        onClick={() => setKind(value)}
        aria-pressed={on}
        className={cn(
          "motion-press flex h-9 shrink-0 items-center gap-2 rounded-full ps-4 pe-1.5 text-sm",
          on ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted hover:text-foreground",
        )}
      >
        {label}
        <span
          className={cn(
            "grid h-6 min-w-[26px] place-items-center rounded-full px-[7px] font-mono text-xs font-bold",
            on ? "bg-surface text-accent-subtle-foreground" : "bg-background-muted text-subtle",
          )}
        >
          {n}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-[18px]">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 [scrollbar-width:none]">
          {chip("all", t("core.dashboard.kind.all"), data.activity.length)}
          {KINDS.filter((k) => counts[k]).map((k) => chip(k, t(`core.dashboard.kind.${k}`), counts[k] ?? 0))}
        </div>
        <label className="ms-auto flex h-[46px] w-[300px] items-center gap-2.5 rounded-full border border-line bg-surface px-4 text-sm max-sm:w-full">
          <Search className="org-faint size-4 shrink-0" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("core.dashboard.search")}
            aria-label={t("core.dashboard.search")}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-[#8a93b0]"
          />
        </label>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        {days.groups.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-subtle">
            {data.activity.length ? t("core.dashboard.no_match") : t("core.dashboard.no_activity")}
          </p>
        ) : (
          days.groups.map((group, index) => (
            <div key={group.day}>
              <div
                className={cn("flex items-center justify-between bg-background-subtle px-5 py-2.5", index > 0 && "border-t border-line")}
              >
                <span className="flex items-baseline gap-2.5">
                  <b className="text-sm text-foreground">
                    {group.day === today
                      ? t("core.dashboard.today")
                      : group.day === yesterday
                        ? t("core.dashboard.yesterday")
                        : formatDay(group.at)}
                  </b>
                  <span className="org-faint text-xs">{t("core.dashboard.n_actions", { n: group.entries.length })}</span>
                </span>
                <span className="org-faint font-mono text-xs font-semibold max-sm:hidden">
                  {group.day.slice(5).replace("-", ".")} · {weekday(group.at)}
                </span>
              </div>
              {group.entries.map((entry) => (
                <Row key={entry.id} entry={entry} open={open === entry.id} onToggle={() => setOpen(open === entry.id ? null : entry.id)} />
              ))}
            </div>
          ))
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-subtle">
          <span>{t("core.dashboard.showing", { total: data.activity.length, n: days.count })}</span>
        </div>
      </section>
    </div>
  );
}

function Row({ entry, open, onToggle }: { entry: Entry; open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const time = formatTime(entry.created_at);
  const details: [string, string][] = [
    ...(entry.target_type ? [[t("core.dashboard.detail.target_type"), entry.target_type] as [string, string]] : []),
    ...(entry.target_id ? [[t("core.dashboard.detail.target"), entry.target_id] as [string, string]] : []),
    ...Object.entries(entry.details ?? {}).map(
      ([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value)] as [string, string],
    ),
  ];
  return (
    <div
      className={cn(
        "border-t border-line",
        `tone-${toneOf(entry.action)}`,
        open && "bg-[#fbfcff] shadow-[inset_3px_0_0_var(--tone-fg)] dark:bg-background-subtle",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-[40px_minmax(0,1fr)_20px] items-center gap-3.5 px-5 py-3 text-start md:grid-cols-[40px_minmax(0,1fr)_170px_70px_20px]"
      >
        <Glyph action={entry.action} />
        <What entry={entry} />
        <span className="max-md:hidden">
          <Who user={entry.user} />
        </span>
        <span className="text-end text-xs font-semibold text-subtle max-md:hidden">{time}</span>
        <ChevronDown className={cn("org-ghost size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <div className="ms-[74px] me-5 mb-3.5 grid grid-cols-2 gap-4 rounded-[14px] border border-[var(--tone-line)] bg-surface px-4 py-3 max-sm:mx-4 md:grid-cols-4">
          <span className="flex flex-col gap-[3px] md:hidden">
            <span className="org-faint text-[11px] font-bold">{t("core.dashboard.field.who")}</span>
            <span className="text-xs font-semibold text-foreground">
              {entry.user || "—"} · <span className="font-mono">{time}</span>
            </span>
          </span>
          {details.map(([key, value]) => (
            <span key={key} className="flex min-w-0 flex-col gap-[3px]">
              <span className="org-faint text-[11px] font-bold">{key}</span>
              <span className="truncate font-mono text-xs font-semibold text-foreground" title={value}>
                {value}
              </span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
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
