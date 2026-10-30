"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { useBrand } from "@/shared/brand-context";
import { useAccess } from "@/shell/access";
import { useI18n } from "@/shared/i18n";
import { START_EVENT } from "@/shared/landing";
import { Glyph, I, useSay, type Tone, min } from "@/shared/landing-kit";

/**
 * The closing band: one sentence, the way in, and three ways on.
 *
 * The button is the hero's, by the same route the header's takes
 * (START_EVENT): on the home page it opens the sign-in card, anywhere it is
 * not answered it is the link to /login. Signed in, it goes into the platform.
 */
export default function CallToAction({ signedIn = false }: { signedIn?: boolean }) {
  const brand = useBrand();
  const { t } = useI18n();
  const say = useSay();
  // A leftover cookie is not a session (see SiteHeader): the API decides.
  const { me } = useAccess(signedIn);

  const start = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (!window.dispatchEvent(new Event(START_EVENT, { cancelable: true }))) event.preventDefault();
  };

  const ways: { tone: Tone; icon: string; title: string; note: string; href?: string; out?: boolean }[] = [
    {
      tone: "blue",
      icon: I.building,
      title: say("Байгууллагад", "For organisations"),
      note: say("Nexus нэвтрүүлэх, ажилтнаа элсүүлэх", "Bring in Nexus and enrol your staff"),
      href: "#identity",
    },
    {
      tone: "violet",
      icon: I.code,
      title: say("Хөгжүүлэгчид", "Developers"),
      note: say("App бичих, каталогт нэмэх", "Write an app, add it to the catalogue"),
      href: "#developers",
    },
    {
      tone: "teal",
      icon: I.book,
      title: say("Баримт бичиг", "Documentation"),
      note: say("Архитектур, танилт, ажиллагаа · 7 хэл", "Architecture, identity, operations · 7 languages"),
      href: brand.docsUrl || undefined,
      out: true,
    },
  ];

  return (
    <section className="lx-s lx-s--band" id="start" aria-labelledby="lx-cta-title">
      <div className="lx-cta">
        <svg className="lx-cta__mark" aria-hidden="true" width="420" height="420" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="30" fill="none" stroke="#fff" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="21" fill="none" stroke="#fff" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="6" fill="#fff" />
          <circle cx="32" cy="11" r="4" fill="#fff" />
          <circle cx="50.2" cy="42.5" r="4" fill="#fff" />
          <circle cx="13.8" cy="42.5" r="4" fill="#fff" />
          <path d="M32 15v11M47 40.5l-9.5-5.5M17 40.5l9.5-5.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <div className="lx-headsplit">
          <div>
            <h2 className="lx-h2 lx-h2--md" id="lx-cta-title">
              {say("Систем бүрээ дахин бүтээхээ боль.", "Stop building every system again.")}
              <br />
              <em>{say("Nexus дээр босго.", "Build it on Nexus.")}</em>
            </h2>
            <p className="lx-cta__lede">
              {say(
                "Танилт, эрх, гарын үсэг, AI, хяналт — бэлэн. Та зөвхөн өөрийн бизнесийн логикоо бичнэ.",
                "Identity, permissions, signatures, AI and monitoring are ready. You write only your own business logic.",
              )}
            </p>
          </div>
          {me ? (
            <Link href={brand.homeUrl || "/apps"} className="lx-pill lx-pill--onaccent lx-pill--large">
              {t("website.action.open_platform")} <ArrowUpRight aria-hidden="true" />
            </Link>
          ) : (
            <Link href="/login" className="lx-pill lx-pill--onaccent lx-pill--icon lx-pill--tall" onClick={start}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span aria-hidden="true">
                <img src="/eid-mongolia.png" alt="" width={28} height={28} />
              </span>
              {t("website.home.sign_in")}
            </Link>
          )}
        </div>
        <div className="lx-grid lx-cta__ways" style={min("260px")}>
          {ways
            .filter((way) => way.href)
            .map((way) => (
              <a
                key={way.title}
                href={way.href}
                {...(way.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className={`t-${way.tone}`}
              >
                <span className="lx-icon lx-icon--card">
                  <Glyph d={way.icon} size={20} />
                </span>
                <span className="lx-stack lx-grow">
                  <b className="lx-b15">{way.title}</b>
                  <span>{way.note}</span>
                </span>
                <Glyph d={way.out ? I.out : I.arrow} size={16} width={2.2} />
              </a>
            ))}
        </div>
      </div>
    </section>
  );
}
