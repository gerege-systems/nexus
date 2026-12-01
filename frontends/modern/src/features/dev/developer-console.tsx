"use client";

/**
 * developer.* — the developer site's own frame, from its design: a bar in the
 * accent colour (the workspace, the site's name, the documentation, the inbox,
 * the account), a rail of the site's sections with the brand at its foot, the
 * page, and beside it the «Дэлгэрэнгүй» column a page fills with <DevSide>
 * (src/features/dev/dev-kit). The session is the platform's (/api/v1/auth/me);
 * a stranger meets the front door (developer-landing).
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AppWindow,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  FileSignature,
  KeyRound,
  Link2,
  ListChecks,
  Activity,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";

import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import DeveloperLanding from "@/features/dev/developer-landing";
import DeveloperSite, { DEV_GUIDES, type DevPageKey } from "@/features/dev/developer-site";
import { DevSideContext } from "@/features/dev/dev-kit";
import { api } from "@/shell/api";
import { initialsOf } from "@/shell/user-menu";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import type { TranslationKey } from "@/shared/i18n";

interface Destination {
  href: string;
  label: string;
  icon: ReactNode;
  exact?: boolean;
}
interface Section {
  id: string;
  items: Destination[];
}
interface App {
  id: string;
  label: string;
  icon: ReactNode;
  sections: Section[];
}

// One app: its groups are the rail's. Kept in this shape so a distribution can
// add a group of its own ahead of "developer.group.integrate".
const APPS: App[] = [
  {
    id: "developer",
    label: "developer.view.title",
    icon: null,
    sections: [
      {
        id: "developer.group.start",
        items: [{ href: "/dev", exact: true, label: "developer.section.overview", icon: <Activity className="w-5 h-5" /> }],
      },
      {
        id: "developer.group.integrate",
        items: [
          { href: "/dev/apps", exact: true, label: "developer.section.apps", icon: <AppWindow className="w-5 h-5" /> },
          { href: "/dev/apps/keys", label: "developer.section.keys", icon: <KeyRound className="w-5 h-5" /> },
          { href: "/dev/apps/redirects", label: "developer.section.redirects", icon: <Link2 className="w-5 h-5" /> },
          { href: "/dev/apps/scopes", label: "developer.section.scopes", icon: <ListChecks className="w-5 h-5" /> },
          { href: "/dev/apps/signing-keys", label: "developer.section.signing_keys", icon: <ShieldCheck className="w-5 h-5" /> },
          { href: "/dev/apps/audit", label: "developer.section.audit", icon: <Activity className="w-5 h-5" /> },
          { href: "/dev/ca", label: "developer.section.ca", icon: <FileSignature className="w-5 h-5" /> },
        ],
      },
      {
        id: "developer.group.account",
        items: [
          { href: "/dev/inbox", label: "developer.section.inbox", icon: <Bell className="w-5 h-5" /> },
          { href: "/dev/workspace", label: "developer.section.workspace", icon: <Building2 className="w-5 h-5" /> },
        ],
      },
      {
        id: "developer.group.reference",
        items: [{ href: "/dev/docs", label: "developer.section.docs", icon: <BookOpen className="w-5 h-5" /> }],
      },
    ],
  },
];

type Me = Awaited<ReturnType<typeof api.getMe>>;

const DeveloperContext = createContext<Me | null>(null);
const DocsContext = createContext<{ docs: string; docsBase: string }>({ docs: "/dev/docs", docsBase: "" });

/** Where the documentation is: this site's page on the docs site, and the docs site's origin ("" without DOCS_HOST). */
export function useDeveloperDocs() {
  return useContext(DocsContext);
}

/** The signed-in developer, for any screen under the frame (null outside it). */
export function useDeveloper(): Me | null {
  return useContext(DeveloperContext);
}

// The longest matching destination is the one lit: "/dev/apps" is exact so
// that its children light their own rows.
function current(pathname: string): string {
  let best = "";
  for (const section of APPS[0]!.sections) {
    for (const item of section.items) {
      const hit = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
      if (hit && item.href.length > best.length) best = item.href;
    }
  }
  return best;
}

export default function DeveloperConsole({
  children,
  docs = "/dev/docs",
  docsBase = "",
}: {
  children: ReactNode;
  docs?: string;
  /** The docs site's origin (`https://<DOCS_HOST>`), or "" for this host's own /docs. */
  docsBase?: string;
}) {
  const pathname = usePathname() || "/dev";
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  const read = useCallback(() => {
    api.getMe().then(setMe, (error: { status?: number }) => (error?.status === 401 ? setMe(null) : setFailed(true)));
  }, []);
  useEffect(read, [read]);
  const load = () => {
    setFailed(false);
    read();
  };

  // The guides are public: drawn in the site's frame whether or not anyone is signed in (or known yet).
  if ((DEV_GUIDES as readonly string[]).includes(pathname)) {
    return (
      <DeveloperSite current={pathname as DevPageKey} docsBase={docsBase} signedIn={!!me} next={pathname}>
        {children}
      </DeveloperSite>
    );
  }
  if (failed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <ErrorState variant="generic" onRetry={load} />
      </div>
    );
  }
  if (me === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <Spinner size="lg" tone="neutral" />
      </div>
    );
  }
  if (me === null) return <DeveloperLanding next={pathname === "/" ? "/dev" : pathname} docsBase={docsBase} />;
  return (
    <DocsContext.Provider value={{ docs, docsBase }}>
      <Frame me={me} pathname={pathname} docs={docs}>
        {children}
      </Frame>
    </DocsContext.Provider>
  );
}

const barButton = "flex h-10 shrink-0 items-center rounded-xl border border-white/20 bg-white/10 text-on-accent hover:bg-white/20";

function Frame({ me, pathname, docs, children }: { me: Me; pathname: string; docs: string; children: ReactNode }) {
  const { t } = useI18n();
  const brand = useBrand();
  const [side, setSide] = useState<HTMLElement | null>(null);
  // The phone's menu is open on the page it was opened on; a new page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const lit = current(pathname);

  const rail = (
    <nav aria-label={t("developer.view.title")} className="px-3.5 pt-1 pb-4">
      {APPS[0]!.sections.map((section) => (
        <div key={section.id}>
          <div className="flex h-10 items-end px-2 pb-1.5 text-xs font-semibold tracking-[.06em] text-subtle uppercase">
            {t(section.id as TranslationKey)}
          </div>
          {section.items.map((item) => {
            const on = item.href === lit;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "mb-0.5 flex min-h-11 items-center gap-3 rounded-xl border px-3 text-sm [&_svg]:size-[18px] [&_svg]:shrink-0",
                  on
                    ? "border-accent bg-accent-soft font-bold text-accent"
                    : "border-transparent font-medium text-foreground hover:bg-surface-hover",
                )}
              >
                {item.icon}
                <span className="min-w-0 flex-1">{t(item.label as TranslationKey)}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="relative z-10 flex shrink-0 flex-wrap items-center gap-y-2.5 bg-accent py-2.5 text-on-accent">
        <button
          type="button"
          aria-label={t("developer.kit.menu")}
          onClick={() => setOpenOn(open ? null : pathname)}
          className={cn(barButton, "ml-3 w-10 justify-center md:hidden")}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <Link
          href="/dev/workspace"
          className="flex h-11 max-w-full min-w-0 items-center gap-2.5 px-3 md:w-60 md:flex-[0_0_240px] md:pl-3.5"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
            <Building2 className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] leading-tight font-bold">{me.tenant_name || "—"}</span>
            <span className="mt-0.5 truncate text-xs leading-snug font-medium opacity-85">{t("developer.section.workspace")}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-80" />
        </Link>
        <div className="hidden min-w-0 flex-[1_1_200px] px-5 text-base font-bold sm:block">{t("developer.view.title")}</div>
        <div className="ml-auto flex items-center justify-end gap-2 pr-3 pl-2.5 md:pr-5">
          <a href={docs} className={cn(barButton, "hidden px-3 text-sm font-semibold sm:flex")}>
            {t("developer.kit.docs")}
          </a>
          <Link href="/dev/inbox" aria-label={t("developer.section.inbox")} className={cn(barButton, "w-10 justify-center")}>
            <Bell className="size-[18px]" />
          </Link>
          <Link
            href="/dev/account"
            aria-label={t("developer.account.title")}
            className={cn(barButton, "max-w-[190px] gap-2 py-0 pr-3 pl-[3px] text-sm font-semibold")}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-warning-solid text-xs font-bold text-foreground">
              {initialsOf(me.name || me.email)}
            </span>
            <span className="hidden truncate sm:inline">{me.name || me.email}</span>
          </Link>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <aside
          className={cn(
            "flex-col overflow-y-auto border-r border-line bg-surface md:flex md:w-60 md:flex-[0_0_240px]",
            open ? "absolute inset-0 z-20 flex" : "hidden",
          )}
        >
          {rail}
          <Link
            href="/dev"
            className="sticky bottom-0 z-[2] mt-auto flex h-16 shrink-0 items-center gap-2.5 border-t border-line bg-surface px-3.5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the brand's logo is served by the deployment, not bundled. */}
            <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-full" />
            <span className="truncate text-sm font-semibold text-foreground">{brand.name}</span>
          </Link>
        </aside>
        <div className="min-w-0 flex-1 overflow-y-auto xl:flex xl:overflow-hidden">
          <main className="min-w-0 px-4 pt-[22px] pb-10 sm:px-6 xl:flex-1 xl:overflow-y-auto">
            <DeveloperContext.Provider value={me}>
              <DevSideContext.Provider value={side}>{children}</DevSideContext.Provider>
            </DeveloperContext.Provider>
          </main>
          <aside
            aria-label={t("developer.kit.details")}
            className="border-t border-line bg-surface px-[18px] pt-5 pb-8 xl:w-80 xl:flex-[0_0_320px] xl:overflow-y-auto xl:border-t-0 xl:border-l"
          >
            <div className="text-xs font-semibold tracking-[.06em] text-subtle uppercase">{t("developer.kit.details")}</div>
            <div ref={setSide} />
          </aside>
        </div>
      </div>
    </div>
  );
}
