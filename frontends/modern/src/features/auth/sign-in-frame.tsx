"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, HelpCircle, Lock, ShieldCheck, UserRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SignInScene } from "@/features/auth/sign-in-scene";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { Tone } from "@/shared/tones";
import LanguageSwitcher from "@/shell/language-switcher";
import { useBrand } from "@/shared/brand-context";

/**
 * The frame of the screens a person meets before they are inside a
 * deployment: sign-in, first-time account binding and the setup wizard. They
 * are one moment in one journey, so they share one frame — a bar with the
 * brand and the language, and a single card in the middle of the page.
 *
 * `linkHome` is off for the setup wizard: before setup there is no home page to
 * go back to. `wide` is the wizard's steps: a card as wide as the screen allows,
 * so the step names fit beside each other.
 */
export function SignInFrame({
  linkHome = true,
  wide = false,
  aside,
  children,
}: {
  linkHome?: boolean;
  wide?: boolean;
  /** Under the way in, above the footer: the sign-in page's word to newcomers. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const brand = useBrand();
  const { t } = useI18n();
  const [host, setHost] = useState("");
  useEffect(() => setHost(window.location.host), []);
  const mark = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
      <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-xl" />
      <span className="text-xl font-extrabold tracking-[-0.03em]">{brand.name}</span>
    </>
  );
  const home = linkHome ? (
    <Link href="/" className="flex items-center gap-2.5 text-foreground no-underline">
      {mark}
    </Link>
  ) : (
    <span className="flex items-center gap-2.5">{mark}</span>
  );

  // The setup wizard's steps want the whole width: the old single card.
  if (wide) {
    return (
      <main className="flex min-h-dvh flex-col bg-background text-foreground">
        <header className="app-bar flex items-center justify-between border-b border-line px-5 sm:px-8">
          {home}
          <LanguageSwitcher />
        </header>
        {/* One column of minmax(0, 1fr), not an auto track: an auto track is as
            wide as the card's widest content, which pushed a phone's page
            sideways once a stepper was inside. */}
        <section className="grid flex-1 grid-cols-1 place-items-center px-6 py-12">
          <Card padding="none" className="signin-card flex w-full max-w-4xl min-w-0 flex-col gap-6 px-6 py-8 sm:p-12">
            {children}
          </Card>
        </section>
      </main>
    );
  }

  // «Нэвтрэх (landing + 3D)»: the landing's side — the brand, the core and
  // its parts in 3D, what one sign-in gives — beside the way in. Below lg the
  // side is left out and the way in has the page.
  const trust: { tone: Tone; icon: ReactNode; title: TranslationKey; note: TranslationKey }[] = [
    { tone: "blue", icon: <ShieldCheck />, title: "auth.frame.trust_eid", note: "auth.frame.trust_eid_d" },
    { tone: "violet", icon: <UserRound />, title: "auth.frame.trust_account", note: "auth.frame.trust_account_d" },
    { tone: "teal", icon: <Activity />, title: "auth.frame.trust_audit", note: "auth.frame.trust_audit_d" },
  ];
  const help = (
    <Link
      href="/"
      className="flex h-[38px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-bold text-muted no-underline hover:text-foreground"
    >
      <HelpCircle className="size-3.5" aria-hidden />
      {t("auth.frame.help")}
    </Link>
  );
  return (
    <main className="grid min-h-dvh bg-surface text-foreground lg:grid-cols-[minmax(0,1fr)_560px]">
      {/* One screen tall and no taller. The picture is the side's ground, at
          full size behind the words, rather than squeezed into what they
          leave; the words sit on it, on a light veil where they are. */}
      <section className="signin-side relative isolate hidden h-dvh flex-col gap-6 overflow-hidden px-14 py-9 lg:sticky lg:top-0 lg:flex">
        <SignInScene className="signin-scene pointer-events-none absolute top-[27%] right-2 bottom-[14%] left-[14%] -z-10" />
        <span className="flex shrink-0 items-center justify-between">
          {home}
          {host ? (
            <Link href="/" className="text-sm font-semibold text-muted no-underline hover:text-foreground">
              {host} ↗
            </Link>
          ) : null}
        </span>
        <div className="flex max-w-[680px] shrink-0 flex-col gap-4">
          <span className="self-start rounded-full bg-accent-soft px-3.5 py-2 text-xs font-extrabold tracking-[0.1em] text-accent-subtle-foreground uppercase">
            {t("auth.frame.eyebrow")}
          </span>
          <p className="m-0 text-[clamp(44px,4vw,60px)] leading-[1.05] font-extrabold tracking-[-0.035em]">
            {t("auth.frame.title_1")}
            <br />
            <span className="text-accent">{t("auth.frame.title_2")}</span>
          </p>
          <p className="m-0 max-w-[600px] text-lg leading-[1.6] text-[#39415f] dark:text-muted">{t("auth.frame.lede")}</p>
        </div>
        <ul className="mt-auto grid max-w-[760px] shrink-0 grid-cols-3 gap-2.5">
          {trust.map((item) => (
            <li
              key={item.title}
              className={cn(
                "flex min-w-0 items-center gap-2.5 rounded-2xl border border-[var(--tone-line)] bg-surface px-3 py-2.5",
                `tone-${item.tone}`,
              )}
            >
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4"
              >
                {item.icon}
              </span>
              <span className="flex min-w-0 flex-col gap-px">
                <b className="truncate text-[15px]">{t(item.title)}</b>
                <span className="text-[13px] leading-snug text-subtle">{t(item.note)}</span>
              </span>
            </li>
          ))}
        </ul>
        <span className="org-faint -mt-2 shrink-0 text-xs">
          © {new Date().getFullYear()} Gerege Systems LLC · {brand.name}
        </span>
      </section>

      <section className="flex min-w-0 flex-col gap-7 border-line bg-surface px-6 py-8 sm:px-12 lg:border-s">
        <div className="flex items-center justify-between gap-3 max-lg:hidden">
          <span className="flex items-center gap-2.5 [&_img]:size-8 [&_img]:rounded-[10px] [&>a>span]:text-sm [&>span>span]:text-sm">
            {home}
          </span>
          <span className="flex items-center gap-2">
            {help}
            <LanguageSwitcher />
          </span>
        </div>
        {/* Below lg the side is left out, so its words come over the way in as a band. */}
        <div className="-mx-6 -mt-8 flex flex-col gap-5 rounded-b-[32px] border-b border-line bg-accent-soft/60 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-6 sm:-mx-12 sm:px-12 lg:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex min-w-0 flex-1 [&_img]:size-9 [&_img]:rounded-full [&>a>span]:text-[17px] [&>a>span]:whitespace-nowrap [&>span>span]:text-[17px] [&>span>span]:whitespace-nowrap">
              {home}
            </span>
            <LanguageSwitcher />
          </div>
          <div className="flex flex-col gap-2">
            <p className="m-0 text-[30px] leading-[1.08] font-extrabold tracking-[-0.03em]">
              {t("auth.frame.title_1")}
              <br />
              <span className="text-accent">{t("auth.frame.title_2")}</span>
            </p>
            <p className="m-0 text-sm leading-normal text-muted">{t("web.phone.signin_lede")}</p>
          </div>
        </div>
        {/* `signin-card` is only a hook: EIDLogin's sign-in variant is drawn
            without its own card inside this one (globals.css). */}
        {/* On a phone the fields are 56px and the buttons 52px, both rounded rather than pills («Mobile — Нэвтрэх»). */}
        <div className="signin-card mx-auto my-auto flex w-full max-w-[420px] min-w-0 flex-col gap-5 max-lg:[&_[data-slot=button]]:min-h-[52px] max-lg:[&_[data-slot=button]]:rounded-2xl! max-lg:[&_[data-slot=input-field]]:h-14! max-lg:[&_[data-slot=input-field]]:rounded-2xl!">
          {children}
        </div>
        {aside ? <div className="mx-auto w-full max-w-[420px] max-lg:hidden">{aside}</div> : null}
        <span className="org-faint flex items-center justify-center gap-1.5 text-xs">
          <Lock className="size-3.5" aria-hidden />
          {t("auth.frame.encrypted")}
          <span className="max-lg:hidden">{host ? ` · ${host}` : ""}</span>
          <span className="lg:hidden">· © {new Date().getFullYear()} Gerege Systems LLC</span>
        </span>
      </section>
    </main>
  );
}

/** Who is asking — the top line of the card. The name comes from the server, never the query. */
export function SignInAsker({ name, note, heading = false }: { name: ReactNode; note: ReactNode; heading?: boolean }) {
  const Name = heading ? "h1" : "strong";
  return (
    <div className="flex flex-col gap-1">
      <Name className="m-0 text-base font-semibold leading-snug text-foreground">{name}</Name>
      <span className="text-sm text-muted">{note}</span>
    </div>
  );
}

/** The card's title and the sentence under it. */
export function SignInHeading({
  title,
  lede,
  level = 1,
  className,
}: {
  title: ReactNode;
  lede?: ReactNode;
  level?: 1 | 2;
  className?: string;
}) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <div className={className}>
      <Title className="m-0 text-[28px] leading-[1.15] font-extrabold tracking-[-0.03em] text-foreground">{title}</Title>
      {lede && <p className="mt-2 text-sm leading-relaxed text-muted">{lede}</p>}
    </div>
  );
}
