import React from "react";
import Sphere from "./sphere";
import type { Slide } from "./types";

/** `*word*` → the accent, `\n` → a line break. */
function rich(text: string) {
  return text.split("\n").map((line, i) => (
    <React.Fragment key={i}>
      {i > 0 && <br />}
      {line.split(/\*([^*]+)\*/).map((part, j) => (j % 2 ? <em key={j}>{part}</em> : part))}
    </React.Fragment>
  ));
}

function Head({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="sl-head">
      <p className="sl-eyebrow">{eyebrow}</p>
      <h2>{rich(title)}</h2>
    </div>
  );
}

function Takeaway({ text, label }: { text?: string; label: string }) {
  if (!text) return null;
  return (
    <div className="sl-takeaway">
      <span>{label}</span>
      <p>{rich(text)}</p>
    </div>
  );
}

/** One slide on the 1920×1080 stage. `deckTitle` and the number go in the footer. */
export default function SlideView({
  slide,
  index,
  total,
  deckTitle,
  active = true,
  english = false,
}: {
  slide: Slide;
  index: number;
  total: number;
  deckTitle: string;
  active?: boolean;
  english?: boolean;
}) {
  const body = (() => {
    switch (slide.kind) {
      case "cover":
        return (
          <>
            <Sphere active={active} />
            <p className="sl-brand">GEREGE NEXUS</p>
            {slide.tags && (
              <div className="sl-tags">
                {slide.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            )}
            <p className="sl-eyebrow">{slide.eyebrow}</p>
            <h1>{rich(slide.title)}</h1>
            <p className="sl-sub">{rich(slide.sub)}</p>
            {slide.meta && <p className="sl-meta">{slide.meta}</p>}
          </>
        );
      case "statement":
        return (
          <>
            <p className="sl-eyebrow">{slide.eyebrow}</p>
            <h1>{rich(slide.title)}</h1>
            {slide.pill && <p className="sl-pill">{slide.pill}</p>}
          </>
        );
      case "cards":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <div className="sl-row sl-grow">
              {slide.cards.map((c) => (
                <div key={c.title} className="sl-card">
                  {c.tag && <span className="sl-tag">{c.tag}</span>}
                  <h3>{rich(c.title)}</h3>
                  <p className="sl-txt">{rich(c.text)}</p>
                </div>
              ))}
            </div>
            <Takeaway text={slide.takeaway} label={english ? "Takeaway" : "Дүгнэлт"} />
          </>
        );
      case "steps":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <ol className="sl-row sl-grow sl-steps">
              {slide.steps.map((s, i) => (
                <li key={s.title} className="sl-card">
                  <p className="sl-num">{String(i + 1).padStart(2, "0")}</p>
                  <h3>{rich(s.title)}</h3>
                  <p className="sl-txt">{rich(s.text)}</p>
                </li>
              ))}
            </ol>
            <Takeaway text={slide.takeaway} label={english ? "Takeaway" : "Дүгнэлт"} />
          </>
        );
      case "stats":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <div className="sl-row sl-grow">
              {slide.stats.map((s) => (
                <div key={s.label} className="sl-card sl-stat">
                  <p className="sl-big">{s.value}</p>
                  <p className="sl-txt">{rich(s.label)}</p>
                </div>
              ))}
            </div>
            <Takeaway text={slide.takeaway} label={english ? "Takeaway" : "Дүгнэлт"} />
          </>
        );
      case "table":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <table className="sl-table">
              <thead>
                <tr>
                  {slide.head.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slide.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{rich(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        );
      case "flow":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <div className="sl-flow sl-grow">
              {slide.nodes.map((n, i) => (
                <React.Fragment key={n.title}>
                  {i > 0 && (
                    <span className="sl-arrow" aria-hidden>
                      →
                    </span>
                  )}
                  <div className="sl-card sl-node">
                    <h3>{rich(n.title)}</h3>
                    {n.text && <p className="sl-txt">{rich(n.text)}</p>}
                  </div>
                </React.Fragment>
              ))}
            </div>
            {slide.caption && <p className="sl-caption">{rich(slide.caption)}</p>}
          </>
        );
      case "layers":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <div className="sl-layers sl-grow">
              {slide.layers.map((l) => (
                <div key={l.name} className="sl-layer">
                  <b>{l.name}</b>
                  <div>
                    {l.items.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      case "split":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <div className="sl-row sl-grow sl-split">
              <ul>
                {slide.points.map((p) => (
                  <li key={p}>{rich(p)}</li>
                ))}
              </ul>
              <figure className="sl-code">
                {slide.codeLabel && <figcaption>{slide.codeLabel}</figcaption>}
                <pre>{slide.code}</pre>
              </figure>
            </div>
          </>
        );
      case "shots":
        return (
          <>
            <Head eyebrow={slide.eyebrow} title={slide.title} />
            <div className="sl-row sl-grow sl-shots">
              {slide.shots.map((shot) => (
                <figure key={shot.src} data-device={shot.device}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a fixed stage, scaled as a whole */}
                  <img src={shot.src} width={shot.width} height={shot.height} alt={shot.alt} loading="lazy" />
                  <figcaption>{rich(shot.caption)}</figcaption>
                </figure>
              ))}
            </div>
          </>
        );
      case "end":
        return (
          <>
            <p className="sl-brand">GEREGE NEXUS</p>
            <h1>{rich(slide.title)}</h1>
            <p className="sl-sub">{rich(slide.sub)}</p>
            {slide.links && (
              <div className="sl-links">
                {slide.links.map((l) => (
                  <a key={l.href} href={l.href}>
                    {l.label} →
                  </a>
                ))}
              </div>
            )}
          </>
        );
    }
  })();

  return (
    <section className={`sl sl-${slide.kind}`} aria-roledescription="slide" aria-label={`${index + 1} / ${total}`}>
      {body}
      {slide.kind !== "cover" && (
        <footer className="sl-foot">
          <span>{deckTitle}</span>
          <span>
            {index + 1} / {total}
          </span>
        </footer>
      )}
    </section>
  );
}
