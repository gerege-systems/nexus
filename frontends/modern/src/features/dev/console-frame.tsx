"use client";

/**
 * developer.<domain> in the main site's three panels (docs/FRONTEND_MODERN.md; esign-platform's DEV-SITE.md): the bar
 * — the mark and «Хөгжүүлэгч», the documentation, the bell, the workspace and its «солих» (or «Нэвтрэх» for a
 * stranger); the left panel «Юу хийх вэ?» — the goals named by the work, each with its state, «Лавлах» under them;
 * the page's middle and step panel beside. A phone: the list is the front page; a goal fills the screen, its current
 * step a sheet under it.
 */
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppWindow, ArrowUpRight, Bell, BookOpen, Check, Fingerprint, FileText, IdCard, LogOut } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RelativeTime } from "@/components/ui/relative-time";
import { cn } from "@/lib/utils";
import { api, type MyNotification } from "@/shell/api";
import LanguageSwitcher from "@/shell/language-switcher";
import { signOut } from "@/shell/sign-out";
import { initialsOf } from "@/shell/user-menu";
import { describeError } from "@/shared/api/error";
import { useBrand } from "@/shared/brand-context";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { isSitePath } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { signIn } from "@/features/dev/developer-site";
import { DevContext, goalDone, mainSite, useDevLoad, type DevData, type GoalId, type Me } from "@/features/dev/console-data";
import { GoalPill, eyebrow, lineButton, mainButton, panel } from "@/features/dev/console-kit";

const GOALS: { id: GoalId; href: string; icon: ReactNode }[] = [
  { id: "build", href: "/dev/build", icon: <AppWindow aria-hidden /> },
  { id: "login", href: "/dev/login", icon: <IdCard aria-hidden /> },
  { id: "eid", href: "/dev/eid", icon: <Fingerprint aria-hidden /> },
];
const ring = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const row = cn("flex items-center gap-3 rounded-[var(--r-card)] text-start", ring);
const tile = "grid size-10 shrink-0 place-items-center rounded-[10px] bg-muted text-foreground [&>svg]:size-[18px]";

function Left({ d, path }: { d: DevData; path: string }) {
  const { t } = useI18n();
  const lit = d.home ? "/dev/build" : path;
  const external = d.docs.startsWith("http");
  return (
    <nav
      aria-label={t("devc.what")}
      className={cn(panel, "flex min-h-0 flex-col gap-2 p-4 lg:overflow-y-auto", !d.home && "max-lg:hidden")}
    >
      <h1 className="m-0 px-1 text-[length:var(--t-20)] font-extrabold text-foreground">{t("devc.what")}</h1>
      <h2 className={cn(eyebrow, "px-1 pt-1")}>{t("devc.goals")}</h2>
      {GOALS.map((g) => (
        <Link
          key={g.id}
          href={g.href}
          aria-current={lit === g.href ? "page" : undefined}
          className={cn(
            row,
            "flex-wrap border bg-surface p-3",
            lit !== g.href
              ? "border-line hover:bg-muted/60"
              : d.home // A phone's front page is the list: nothing chosen there.
                ? "border-line lg:border-2 lg:border-foreground lg:bg-[var(--c-yellow-soft)] lg:p-[11px]"
                : "border-2 border-foreground bg-[var(--c-yellow-soft)] p-[11px]",
          )}
        >
          <i className={tile}>{g.icon}</i>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <b className="text-[length:var(--t-14)] font-extrabold text-foreground">{t(`devc.goal.${g.id}`)}</b>
            <small className="text-[length:var(--t-12)] text-muted-foreground">{t(`devc.goal.${g.id}_sub`)}</small>
          </span>
          {d.me ? <span className="basis-full">{d.loaded ? <GoalPill done={goalDone(d, g.id)} /> : null}</span> : null}
        </Link>
      ))}
      <h2 className={cn(eyebrow, "mt-auto border-t border-line px-1 pt-4")}>{t("devc.refs")}</h2>
      <Link
        href="/dev/docs"
        aria-current={path === "/dev/docs" ? "page" : undefined}
        className={cn(row, "min-h-14 px-1 hover:bg-muted", path === "/dev/docs" && "bg-muted")}
      >
        <i className={tile}>
          <BookOpen aria-hidden />
        </i>
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <b className="text-[length:var(--t-14)] font-extrabold text-foreground">{t("devc.ref.api")}</b>
          <small className="text-[length:var(--t-12)] text-muted-foreground">{t("devc.ref.api_sub")}</small>
        </span>
      </Link>
      {external ? (
        <a href={d.docs} className={cn(row, "min-h-14 px-1 hover:bg-muted")}>
          <i className={tile}>
            <FileText aria-hidden />
          </i>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <b className="text-[length:var(--t-14)] font-extrabold text-foreground">{t("devc.ref.docs")}</b>
            <small className="text-[length:var(--t-12)] text-muted-foreground">{t("devc.ref.docs_sub")}</small>
          </span>
          <ArrowUpRight aria-hidden className="size-4 text-muted-foreground" />
        </a>
      ) : null}
    </nav>
  );
}

type Tenants = Awaited<ReturnType<typeof api.getTenants>>;

/** The bar's popup: the workspaces to go to (the sandbox opened when there is none), who is signed in, «Гарах». */
function WorkspacePop({ me, onClose }: { me: Me; onClose: () => void }) {
  const { t } = useI18n();
  const [list, setList] = useState<Tenants | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api.getTenants().then(setList, (e: unknown) => setError(describeError(e, t)));
  }, [t]);
  const go = async (id: string | null) => {
    setBusy(id ?? "sandbox");
    setError("");
    try {
      // The session changes under everything read so far: a whole load.
      await api.switchTenant(id ?? ((await api.mySandbox()) ?? (await api.openSandbox())).workspace_id);
      window.location.reload();
    } catch (e) {
      setError(describeError(e, t));
      setBusy("");
    }
  };
  const tenants = list?.tenants ?? [];
  const kind = (x: Tenants["tenants"][number]) =>
    x.sandbox ? t("devc.ws.sandbox") : x.kind === "personal" ? t("devc.ws.personal") : t("devc.ws.org");
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        {...keepTypedInput()}
        className="max-h-[85dvh] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[var(--r-panel)] p-5"
      >
        <DialogTitle className="text-[length:var(--t-20)] font-extrabold">{t("devc.ws.title")}</DialogTitle>
        <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">{t("devc.ws.lead")}</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {tenants.map((x) => (
            <li key={x.id} className="flex min-h-14 items-center gap-3 border-b border-line">
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-[length:var(--t-14)] font-bold">{x.name}</b>
                <small className="text-[length:var(--t-12)] text-muted-foreground">
                  {kind(x)} · {x.slug}
                </small>
              </span>
              {x.id === list?.current ? (
                <em className="inline-flex h-7 items-center gap-1 rounded-[var(--r-pill)] bg-[var(--success-subtle)] px-2.5 text-[length:var(--t-12)] font-extrabold text-[var(--success-foreground)] not-italic">
                  <Check aria-hidden className="size-3.5" /> {t("devc.ws.current")}
                </em>
              ) : (
                <button type="button" className={lineButton} disabled={!!busy} onClick={() => void go(x.id)}>
                  {busy === x.id ? "…" : t("devc.ws.switch")}
                </button>
              )}
            </li>
          ))}
          {list && !tenants.some((x) => x.sandbox) ? (
            <li className="flex min-h-14 items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="text-[length:var(--t-14)] font-bold">{t("devc.ws.open_sandbox")}</b>
                <small className="text-[length:var(--t-12)] text-muted-foreground">{t("devc.ws.sandbox_sub")}</small>
              </span>
              <button type="button" className={lineButton} disabled={!!busy} onClick={() => void go(null)}>
                {busy === "sandbox" ? "…" : t("devc.open")}
              </button>
            </li>
          ) : null}
        </ul>
        {error && (
          <p role="alert" className="m-0 text-[length:var(--t-14)] font-bold text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3 border-t border-line pt-4">
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-[length:var(--t-14)] font-bold">{me.name || me.email}</b>
            <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{me.email}</small>
          </span>
          <LanguageSwitcher />
          <button
            type="button"
            className={lineButton}
            onClick={() =>
              void signOut(
                (href) => window.location.assign(href),
                () => setError(t("web.error.sign_out_failed")),
              )
            }
          >
            <LogOut aria-hidden /> {t("devc.ws.sign_out")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The bell: what the person's apps told them — opened, read, all marked read; a message's link followed. */
function DevBell() {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<MyNotification[] | null>(null);
  useEffect(() => {
    api.getMyUnreadCount().then(
      (r) => setUnread(r.unread),
      () => {},
    );
  }, []);
  useEffect(() => {
    if (open)
      api.getMyNotifications("").then(
        (r) => setItems(r.items),
        () => setItems([]),
      );
  }, [open]);
  const stamp = (n: MyNotification) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() });
  const choose = (n: MyNotification) => {
    if (!n.read_at) {
      setItems((all) => all?.map((x) => (x.id === n.id ? stamp(x) : x)) ?? null);
      setUnread((c) => Math.max(0, c - 1));
      api.markNotificationRead(n.id).catch(() => {});
    }
    if (n.link && isSitePath(n.link) && openNotificationLink(n.link, router.push)) setOpen(false);
  };
  const readAll = () => {
    setItems((all) => all?.map(stamp) ?? null);
    setUnread(0);
    api.markAllNotificationsRead().catch(() => {});
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread ? t("devc.bell.unread", { n: unread }) : t("devc.bell")}
          className={cn(
            "relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface hover:bg-muted",
            ring,
          )}
        >
          <Bell aria-hidden className="size-[18px]" />
          {unread > 0 && <span aria-hidden className="absolute top-2 right-2 size-2.5 rounded-full bg-[var(--c-yellow)]" />}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[70dvh] w-[380px] max-w-[calc(100vw-32px)] flex-col gap-2 rounded-[var(--r-card)] p-4"
      >
        <div className="flex items-center gap-2">
          <b className="flex-1 text-[length:var(--t-16)] font-extrabold">{t("devc.bell")}</b>
          {unread > 0 && (
            <button
              type="button"
              onClick={readAll}
              className={cn("h-11 rounded-[var(--r-btn)] px-2 text-[length:var(--t-12)] font-extrabold text-primary", ring)}
            >
              {t("web.notifications.mark_all_read")}
            </button>
          )}
        </div>
        <ul className="m-0 flex min-h-0 list-none flex-col overflow-y-auto p-0">
          {items === null ? (
            <li role="status" className="py-6 text-center text-[length:var(--t-14)] text-muted-foreground">
              {t("base.message.loading")}
            </li>
          ) : items.length === 0 ? (
            <li className="py-6 text-center text-[length:var(--t-14)] text-muted-foreground">{t("web.notifications.empty")}</li>
          ) : (
            items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => choose(n)} className={cn(row, "w-full items-start p-2 hover:bg-muted")}>
                  <span
                    aria-hidden
                    className={cn("mt-2 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-[var(--c-yellow)]")}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className={cn("text-[length:var(--t-14)]", n.read_at ? "font-medium" : "font-extrabold")}>{n.title}</b>
                    {n.body && <small className="text-[length:var(--t-12)] text-muted-foreground">{n.body}</small>}
                    <small className="text-[length:var(--t-12)] text-muted-foreground">
                      {n.sender ? `${n.sender} · ` : ""}
                      <RelativeTime date={n.created_at} />
                    </small>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function Bar({ d, path }: { d: DevData; path: string }) {
  const { t } = useI18n();
  const brand = useBrand();
  const [pop, setPop] = useState(false);
  return (
    // A phone in a goal: the goal is the whole screen, its × the way back (the bar is the list's).
    <header
      className={cn(
        "sticky top-0 z-30 flex h-[72px] shrink-0 items-center gap-2 bg-[var(--c-ground)] px-4 lg:px-5",
        !d.home && "max-lg:hidden",
      )}
    >
      <Link href="/" className={cn("flex min-w-0 items-center gap-2.5 rounded-[var(--r-btn)]", ring)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
        <img src={brand.logoUrl} width={36} height={36} alt="" className="size-9 shrink-0 rounded-[10px] object-contain" />
        <b className="truncate text-[length:var(--t-20)] leading-none font-extrabold tracking-[-0.03em] text-primary max-sm:hidden">
          {brand.shortName}
        </b>
        <em className="inline-flex h-7 items-center rounded-[var(--r-pill)] bg-[var(--c-brand-soft)] px-2.5 text-[length:var(--t-12)] font-extrabold text-primary not-italic">
          {t("devc.developer")}
        </em>
      </Link>
      <span className="flex-1" />
      <a
        href={d.docs}
        aria-label={t("devc.ref.docs")}
        className={cn(lineButton, "rounded-full max-md:w-11 max-md:justify-center max-md:px-0")}
      >
        <FileText aria-hidden />
        <span className="max-md:hidden">{t("devc.ref.docs")}</span>
      </a>
      {d.me ? (
        <>
          <DevBell />
          <button
            type="button"
            onClick={() => setPop(true)}
            aria-label={t("devc.ws.title")}
            className={cn(
              "flex h-12 min-w-0 items-center gap-2 rounded-full border border-line bg-surface p-1 hover:bg-muted md:pe-4",
              ring,
            )}
          >
            <i className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--c-brand-soft)] text-[length:var(--t-12)] font-extrabold text-primary not-italic">
              {initialsOf(d.me.tenant_name || d.me.name || d.me.email)}
            </i>
            <span className="flex min-w-0 flex-col text-start leading-tight max-md:hidden">
              <b className="max-w-[180px] truncate text-[length:var(--t-14)] font-extrabold">{d.me.tenant_name || d.me.name}</b>
              <small className="text-[length:var(--t-12)] text-muted-foreground">
                {t("devc.ws.title")} · <u className="font-extrabold text-primary no-underline">{t("devc.ws.change")}</u>
              </small>
            </span>
          </button>
          {pop && <WorkspacePop me={d.me} onClose={() => setPop(false)} />}
        </>
      ) : (
        <button type="button" className={cn(mainButton, "w-auto")} onClick={() => signIn(path)}>
          {t("devc.sign_in")}
        </button>
      )}
    </header>
  );
}

export function ConsoleFrame({ me, path, docs, children }: { me: Me | null; path: string; docs: string; children: ReactNode }) {
  const home = path === "/" || path === "/dev";
  // Without a docs site the documentation is the main site's own /docs (this host serves none).
  const d = useDevLoad(me, home, docs.startsWith("http") ? docs : `${mainSite()}/docs/systems-developer`);
  return (
    <DevContext.Provider value={d}>
      <div className="flex min-h-dvh flex-col bg-[var(--c-ground)] text-foreground lg:h-dvh">
        <Bar d={d} path={home ? "/dev" : path} />
        <div
          className={cn(
            "grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-5 px-4 pb-5 lg:grid-cols-[310px_minmax(0,1fr)_360px] lg:px-5",
            !home && "max-lg:pt-4",
          )}
        >
          <Left d={d} path={path} />
          {children}
        </div>
      </div>
    </DevContext.Provider>
  );
}
