"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import LanguageSwitcher from "@/shell/language-switcher";
import { START_EVENT, menuHref, type LandingSection } from "@/shared/landing";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { useAccess } from "@/shell/access";

/**
 * The public header: the mark on the left, the menu in the middle, the two
 * ways in on the right.
 *
 * Each section item jumps to its section on the home page, or opens the page
 * of its own a section has (src/shared/landing.ts `menuHref`). They are listed in the
 * order the page renders those sections, and the list comes from the page
 * rather than being written out here: a deployment that drops a section must
 * not be left with a menu item pointing nowhere.
 *
 * The menu's last item, in the narrow screen's panel only (the wide bar has
 * room for the sections), leaves for the published documentation, so it opens in a new
 * tab and carries `rel="noopener"` rather than silently replacing the page
 * someone is reading. Its address is the deployment's (`BRAND_DOCS_URL`), and
 * a deployment that has not named one gets no item: the old fallback was the
 * platform's private repository, a login wall for every public visitor.
 *
 * The sign-in button opens the hero's sign-in card on the home page and is the
 * full sign-in screen everywhere else. A visitor with a session sees one
 * button, into the platform.
 *
 * On a narrow screen the same items are behind a button rather than gone.
 * They used to be gone: the stylesheet hid the nav below 1024px and the
 * language switcher below 640px, and nothing replaced either — a phone got a
 * logo and a Sign in button, and no way to reach any section of the page or to
 * read it in another language.
 */
export default function SiteHeader({ sections, signedIn = false }: { sections: LandingSection[]; signedIn?: boolean }) {
  const { t } = useI18n();
  const brand = useBrand();
  // The cookie only says a session was once handed out; one that has expired
  // (90 minutes idle, 12 hours in all) leaves it behind. Whether it is still
  // good is the API's answer, the hero's too: until it says so, the way in.
  const { me } = useAccess(signedIn);
  const inside = Boolean(me);
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);

  // Three ways out, because a panel that covers the page and can only be
  // dismissed by finding the same small button again is a trap on a phone: the
  // button, Escape, and a tap anywhere else.
  //
  // "Anywhere else" is measured against the whole header rather than the panel,
  // so a tap on the button itself is inside and is left to the button — closing
  // here and reopening there would make it look like the button does nothing.
  //
  // pointerdown rather than click: it fires for touch and mouse alike, and it
  // fires before the tap has a chance to activate whatever is underneath, so
  // the first tap outside dismisses instead of also pressing something.
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && header.current?.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const start = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (!window.dispatchEvent(new Event(START_EVENT, { cancelable: true }))) event.preventDefault();
  };

  // The bar holds the page's own sections; the manual, which leaves the page,
  // waits in the menu and the footer — six items, the language and the way in
  // are what a 1280px bar has room for.
  const items = (withDocs: boolean) => (
    <>
      {sections.map((section) => {
        const link = menuHref(section);
        if (!link) return null;
        return (
          <Link key={section} href={link.href} onClick={() => setOpen(false)}>
            {t(link.label)}
          </Link>
        );
      })}
      {withDocs && brand.docsUrl ? (
        <a href={brand.docsUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
          {t("website.menu.docs")}
        </a>
      ) : null}
    </>
  );

  return (
    <header className="lx-nav" ref={header}>
      <div className="lx-nav__bar">
        <Link href="/" className="lx-brand">
          {/* The logo is the deployment's address (BRAND_LOGO_URL), often another
            host; the optimiser would fetch it back through itself for 36px. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logoUrl} alt="" width={36} height={36} />
          <span>{brand.name}</span>
        </Link>
        <nav className="lx-nav__links" aria-label={t("website.menu.toggle")}>
          {items(false)}
        </nav>
        <div className="lx-nav__actions">
          <span className="lx-lang">
            <LanguageSwitcher />
          </span>
          {inside ? (
            <Link href={brand.homeUrl || "/apps"} className="lx-pill lx-pill--accent">
              {t("website.action.open_platform")}
            </Link>
          ) : (
            // On the home page the hero answers START_EVENT and opens the sign-in
            // card in place; anywhere else this is the link to /login.
            <Link href="/login" className="lx-pill lx-pill--accent lx-pill--icon" onClick={start}>
              {/* eID Mongolia's own mark, the one its widget draws (public/eid-mongolia.png). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span aria-hidden="true">
                <img src="/eid-mongolia.png" alt="" width={26} height={26} />
              </span>
              {t("website.home.sign_in")}
            </Link>
          )}
          {/* The button is the only part of this header that a wide screen never
            shows: from 1024px every item is already on the bar. */}
          <button
            type="button"
            className="lx-nav__toggle"
            aria-expanded={open}
            aria-controls="lx-mobile-menu"
            aria-label={t("website.menu.toggle")}
            onClick={() => setOpen((was) => !was)}
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="lx-nav__menu" id="lx-mobile-menu">
          <nav aria-label={t("website.menu.toggle")}>{items(true)}</nav>
          {/* The language switcher and "Sign in" live here too: on a narrow
              bar there is room for one button, and a reader who cannot find
              their own language leaves. */}
          <div className="lx-nav__menu-row">
            <LanguageSwitcher />
            {!inside && (
              <Link href="/login" className="lx-pill lx-pill--light" onClick={() => setOpen(false)}>
                {t("website.action.sign_in")}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
