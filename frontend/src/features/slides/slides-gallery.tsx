import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { DECKS } from "./decks";
import "./slides.css";

/** /docs/slides — every deck as a card: the overview first, then a deck per host. */
export default function SlidesGallery() {
  return (
    <div className="sl-gallery bg-card text-foreground">
      <div className="mx-auto max-w-[1240px] px-8 pt-10 pb-16 max-sm:px-4">
        <Link
          href="/docs"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground-muted no-underline hover:text-accent"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Баримт бичиг
        </Link>
        <h1 className="mt-5 text-[clamp(2rem,4vw,3rem)] leading-[1.05] font-extrabold tracking-[-0.03em]">Танилцуулгууд</h1>
        <p className="mt-3 max-w-[64ch] text-[1.0625rem] leading-relaxed text-foreground-muted">
          Gerege Nexus-ийн ерөнхий танилцуулга, бүрэлдэхүүн хост бүрийн слайд. Сум, Space товчоор гүйлгэнэ, F — бүтэн дэлгэц, «PDF» — хэвлэж
          хадгална.
        </p>
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {DECKS.map((deck) => (
            <li key={deck.slug} data-deck={deck.slug}>
              <Link
                href={`/docs/slides/${deck.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card no-underline outline-none hover:border-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="sl-thumb">
                  <i>{deck.slides.length} слайд</i>
                  <small>{deck.eyebrow}</small>
                  <b>{deck.title}</b>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <p className="text-sm leading-6 text-foreground-muted">{deck.description}</p>
                  <p className="flex flex-wrap gap-1.5">
                    {deck.hosts.map((host) => (
                      <code key={host} className="rounded-md bg-background-muted px-1.5 py-0.5 text-xs text-foreground-muted">
                        {host}
                      </code>
                    ))}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-sm font-bold text-accent">
                    Танилцуулга нээх
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
