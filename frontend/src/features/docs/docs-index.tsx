import Link from "next/link";
import { ArrowRight, Code2, ServerCog, Sparkles } from "lucide-react";

import { docHref, groupOf } from "@/features/docs/tones";
import type { DocPage } from "@/features/docs/docs";

// The UI library's cn() is client-only; these server components only join a tone to fixed classes.
const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" ");

const LANGUAGE: Record<string, string> = {
  mn: "Монгол",
  en: "English",
  ar: "العربية",
  zh: "中文",
  fr: "Français",
  ru: "Русский",
  es: "Español",
};
const START = [
  {
    tone: "tone-blue",
    Icon: Sparkles,
    who: ["Шинэ хөгжүүлэгч", "New developer"],
    goal: ["Платформыг ойлгох", "Understand the platform"],
    slugs: ["index", "architecture", "modules"],
  },
  {
    tone: "tone-amber",
    Icon: ServerCog,
    who: ["Оператор", "Operator"],
    goal: ["Ажиллуулах, сэргээх", "Run and recover"],
    slugs: ["operations", "runbooks", "identity"],
  },
  {
    tone: "tone-sky",
    Icon: Code2,
    who: ["Клиент хөгжүүлэгч", "Client developer"],
    goal: ["Native ба mini app", "Native and mini apps"],
    slugs: ["shell-contract", "mini-apps", "translation"],
  },
];

/**
 * Баримтын индекс in the design: where to start by role, then every group as a
 * section — the introduction's languages, the documents as cards with their
 * reading time and tags, the project policy as a short row.
 */
export default function DocsIndex({ pages, english }: { pages: DocPage[]; english: boolean }) {
  const pick = (pair: string[]) => (english ? pair[1] : pair[0]);
  const title = (page: DocPage) => (english ? page.en.title : page.title);
  const about = (page: DocPage) => (english ? page.en.summary || page.description : page.description);
  const min = english ? "min" : "мин";
  const bySlug = (slug: string) => pages.find((page) => page.slug === slug);
  const groups = [...new Set(pages.map((page) => page.group))].map((name) => ({
    name,
    pages: pages.filter((page) => page.group === name && page.slug !== "documents"),
  }));

  return (
    <>
      <section className="mt-9">
        <h3 className="m-0 text-[13px] font-extrabold tracking-[0.08em] text-subtle uppercase">
          {english ? "Where to start?" : "Хаанаас эхлэх вэ?"}
        </h3>
        <div className="mt-3 grid grid-cols-3 gap-3 max-lg:grid-cols-1">
          {START.map((path) => (
            <div
              key={path.slugs[0]}
              className={cx(
                path.tone,
                "flex flex-col gap-3 rounded-[18px] border border-[var(--tone-line)] bg-[linear-gradient(180deg,var(--tone-soft),var(--color-card)_70%)] p-4",
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--tone-fg)] text-white">
                  <path.Icon className="size-4" aria-hidden />
                </span>
                <span>
                  <b className="block text-[15px]">{pick(path.who)}</b>
                  <small className="text-xs font-semibold text-subtle">{pick(path.goal)}</small>
                </span>
              </div>
              <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
                {path.slugs
                  .map(bySlug)
                  .filter((page): page is DocPage => !!page)
                  .map((page, i) => (
                    <li key={page.slug}>
                      <Link
                        href={docHref(page.slug, english)}
                        className="flex items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-sm font-bold text-foreground-muted no-underline hover:bg-card hover:text-[var(--tone-ink)]"
                      >
                        <em className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-[var(--tone-line)] bg-card text-[11px] font-extrabold text-[var(--tone-ink)] not-italic">
                          {i + 1}
                        </em>
                        {title(page)}
                        <small className="ms-auto text-[11.5px] font-semibold text-foreground-subtle">
                          {page.fresh ? (english ? "new" : "шинэ") : page.minutes ? `${page.minutes} ${min}` : ""}
                        </small>
                      </Link>
                    </li>
                  ))}
              </ol>
            </div>
          ))}
        </div>
      </section>
      <div aria-hidden className="mt-10 mb-1 h-px bg-line" />

      {groups.map(({ name, pages: members }) => {
        const { tone, Icon, en, about: line } = groupOf(name);
        const id = `g-${pages.find((page) => page.group === name)!.slug}`;
        const languages = members.find((page) => page.translations.length > 1);
        const policy = name === "Төслийн журам";
        return (
          <section key={name} id={id} className={cx(tone, "group/sec mt-9 scroll-mt-6")}>
            <div className="flex items-center gap-3">
              <span className="grid size-[34px] place-items-center rounded-[10px] bg-[var(--tone-fg)] text-white">
                <Icon className="size-[17px]" aria-hidden />
              </span>
              <h2 className="m-0 text-2xl font-extrabold tracking-[-0.02em] text-foreground">{english ? en : name}</h2>
              <a
                href={`#${id}`}
                aria-hidden
                className="font-extrabold text-foreground-subtle no-underline opacity-0 group-hover/sec:opacity-100"
              >
                #
              </a>
              <span className="ms-auto rounded-full bg-[var(--tone-soft)] px-2.5 py-1 text-xs font-bold text-[var(--tone-ink)]">
                {languages
                  ? `${languages.translations.length + 1} ${english ? "languages" : "хэлээр"}`
                  : `${members.length} ${english ? "documents" : "баримт"}`}
              </span>
            </div>
            <p className="ms-[46px] mt-1.5 mb-0 text-sm font-semibold text-subtle">{english ? line[1] : line[0]}</p>

            {languages ? (
              <div className="mt-3.5 grid grid-cols-4 gap-2 max-md:grid-cols-2">
                {[
                  { lang: "mn", href: docHref(languages.slug, false), file: `${languages.src} · ${english ? "original" : "эх"}` },
                  ...languages.translations.map((tr) => ({
                    lang: tr.lang,
                    href: `/docs/${languages.slug}/${tr.lang}`,
                    file: tr.src.split("/").pop()!,
                  })),
                ].map((tr) => (
                  <Link
                    key={tr.lang}
                    href={tr.href}
                    className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2.5 text-foreground no-underline hover:border-accent/30 hover:bg-accent-soft/50"
                  >
                    <b className="text-sm">{LANGUAGE[tr.lang] ?? tr.lang}</b>
                    <span className="truncate font-mono text-[11px] text-foreground-subtle">{tr.file}</span>
                  </Link>
                ))}
              </div>
            ) : policy ? (
              <div className="mt-3.5 grid grid-cols-3 gap-2.5 max-md:grid-cols-1">
                {members.map((page) => (
                  <Link
                    key={page.slug}
                    href={docHref(page.slug, english)}
                    className="flex flex-col gap-1 rounded-[14px] border border-line px-3.5 py-3 text-foreground no-underline hover:border-[var(--tone-line)] hover:bg-[var(--tone-soft)]"
                  >
                    <b className="flex items-center gap-1.5 text-sm">
                      {title(page)}
                      {page.translations.some((tr) => tr.lang === "en") && (
                        <em className="rounded-md bg-background-muted px-1.5 py-px text-[10.5px] font-extrabold text-subtle not-italic">
                          EN
                        </em>
                      )}
                    </b>
                    <span className="text-[12.5px] font-semibold text-subtle">{english ? page.en.sub : page.sub}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="mt-3.5 grid grid-cols-2 gap-3 max-md:grid-cols-1">
                {members.map((page) => (
                  <Link
                    key={page.slug}
                    href={docHref(page.slug, english)}
                    className="group relative grid grid-cols-[38px_minmax(0,1fr)] gap-3.5 rounded-2xl border border-line bg-card py-4 ps-4 pe-[18px] text-foreground no-underline transition hover:border-[var(--tone-line)] hover:bg-[linear-gradient(165deg,var(--tone-soft),var(--color-card)_60%)]"
                  >
                    <span className="grid size-[38px] place-items-center rounded-[11px] border border-[var(--tone-line)] bg-[var(--tone-soft)] text-[var(--tone-fg)]">
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span className="flex min-w-0 flex-col gap-[5px]">
                      <span className="flex items-center gap-2">
                        <b className="text-base font-extrabold">{title(page)}</b>
                        {page.fresh ? (
                          <em className="tone-teal ms-auto rounded-full bg-[var(--tone-soft)] px-[7px] py-0.5 text-[10.5px] font-extrabold text-[var(--tone-ink)] not-italic">
                            {english ? "New" : "Шинэ"}
                          </em>
                        ) : (
                          page.minutes && (
                            <span className="ms-auto text-xs font-bold whitespace-nowrap text-foreground-subtle">
                              {page.minutes} {min}
                            </span>
                          )
                        )}
                      </span>
                      <span className="line-clamp-2 text-sm leading-[1.55] font-medium text-foreground-muted">{about(page)}</span>
                      {page.tags.length > 0 && (
                        <span className="mt-1.5 flex flex-wrap items-center gap-[5px] pe-[34px]">
                          {page.tags.map((tag) => (
                            <em
                              key={tag}
                              className="rounded-md bg-background-muted px-[7px] py-0.5 text-[11.5px] font-bold text-foreground-muted not-italic"
                            >
                              {tag}
                            </em>
                          ))}
                        </span>
                      )}
                    </span>
                    <span
                      aria-hidden
                      className="absolute end-3.5 bottom-3.5 grid size-[26px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] transition group-hover:bg-[var(--tone-fg)] group-hover:text-white"
                    >
                      <ArrowRight className="size-[13px]" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
