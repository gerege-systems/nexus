/**
 * A deck is data: a list of slides, each one of a few layouts the viewer
 * (deck-viewer.tsx) draws on a 1920×1080 stage. One idea per slide, the
 * headline says the point — the body is its evidence.
 *
 * Text: `*word*` in a title marks the accent; `\n` breaks a line.
 */

export type Slide =
  /** The first slide: product, line under it, a few tags, place and year. */
  | { kind: "cover"; eyebrow: string; title: string; sub: string; tags?: string[]; meta?: string }
  /** One sentence, large — the turn of the story (problem → answer). */
  | { kind: "statement"; eyebrow: string; title: string; pill?: string }
  /** 2–4 cards side by side; `tag` is a short label or number on top. */
  | { kind: "cards"; eyebrow: string; title: string; cards: { tag?: string; title: string; text: string }[]; takeaway?: string }
  /** 3–5 numbered steps, left to right. */
  | { kind: "steps"; eyebrow: string; title: string; steps: { title: string; text: string }[]; takeaway?: string }
  /** 3–4 big numbers with a label each — every number must be true in the code or docs. */
  | { kind: "stats"; eyebrow: string; title: string; stats: { value: string; label: string }[]; takeaway?: string }
  /** A small table, at most 6 rows × 4 columns. */
  | { kind: "table"; eyebrow: string; title: string; head: string[]; rows: string[][] }
  /** Boxes joined by arrows, left to right: a request's path, a pipeline. 3–6 nodes. */
  | { kind: "flow"; eyebrow: string; title: string; nodes: { title: string; text?: string }[]; caption?: string }
  /** A stack drawn top to bottom: layers of an architecture. 3–5 layers. */
  | { kind: "layers"; eyebrow: string; title: string; layers: { name: string; items: string[] }[] }
  /** Points on the left, a code/config block on the right. */
  | { kind: "split"; eyebrow: string; title: string; points: string[]; code: string; codeLabel?: string }
  /** Real screenshots, 1–3 side by side; `src` is a static import's `.src`, `device` sets the frame. */
  | {
      kind: "shots";
      eyebrow: string;
      title: string;
      shots: { src: string; width: number; height: number; alt: string; caption: string; device: "phone" | "desktop" }[];
    }
  /** The last slide: where to go next. */
  | { kind: "end"; title: string; sub: string; links?: { label: string; href: string }[] };

export interface Deck {
  /** URL segment: /docs/presentations/<slug>. */
  slug: string;
  /** Gallery card: small line above, title, one-sentence description. */
  eyebrow: string;
  title: string;
  description: string;
  /** The hosts this deck covers, shown on the card (e.g. "admin.*"). */
  hosts: string[];
  slides: Slide[];
}
