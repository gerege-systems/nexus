import Link from "next/link";
import { cn } from "@gerege-systems/ui";

/**
 * The docs site's MN / EN: two links to the same page in the other language,
 * not the app's locale — the language here is in the address, so a page is the
 * same for everybody who opens it and can be shared as it is read.
 */
export default function DocsLanguageToggle({ english, mn, en }: { english: boolean; mn: string; en: string }) {
  const item = (on: boolean) =>
    cn(
      "grid h-8 place-items-center rounded-full px-3 text-xs font-bold no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? "bg-card text-accent shadow-sm" : "text-muted hover:text-foreground",
    );
  return (
    <nav
      aria-label={english ? "Language" : "Хэл"}
      className="inline-flex items-center gap-0.5 rounded-full border border-line bg-background-subtle p-1"
    >
      <Link href={mn} hrefLang="mn" lang="mn" aria-current={english ? undefined : "page"} className={item(!english)}>
        MN<span className="sr-only"> Монгол</span>
      </Link>
      <Link href={en} hrefLang="en" lang="en" aria-current={english ? "page" : undefined} className={item(english)}>
        EN<span className="sr-only"> English</span>
      </Link>
    </nav>
  );
}
