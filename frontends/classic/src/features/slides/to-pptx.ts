/**
 * A deck as a PowerPoint file, built in the browser from the same data the
 * viewer draws — real text boxes, tables and shapes, editable in PowerPoint,
 * Keynote or Google Slides. The 1920×1080 stage maps to the 13.33″×7.5″ wide
 * layout: 144 px to the inch, a stage pixel is half a point of type.
 *
 * The deck's colours are read from its root's CSS variables (slides.css), so
 * the file and the screen never disagree.
 */
import type PptxGenJS from "pptxgenjs";
import type { Deck, Slide } from "./types";

const W = 13.333;
const X = 0.89; // 128 px side margin
const IW = W - 2 * X;
const BODY_Y = 2.35;
const BODY_B = 6.45;
const FONT = "Arial";
const MONO = "Courier New";
const INK = "FFFFFF";
const SOFT = "E2EAFF";
const DIM = "A9B6D9";

type Pal = { lo: string; hi: string; accent: string };
type Runs = PptxGenJS.TextProps[];

const hex = (root: HTMLElement, name: string, fallback: string) =>
  getComputedStyle(root).getPropertyValue(name).trim().replace("#", "").toUpperCase() || fallback;

/** `*word*` → the accent, `\n` → a line break, as the viewer draws them. */
function rich(text: string, base: PptxGenJS.TextPropsOptions, accent: string): Runs {
  const runs: Runs = [];
  text.split("\n").forEach((line, i, lines) => {
    const parts = line.split(/\*([^*]+)\*/);
    parts.forEach((part, j) => {
      if (!part) return;
      runs.push({ text: part, options: { ...base, ...(j % 2 ? { color: accent } : {}) } });
    });
    if (i < lines.length - 1 && runs.length) runs[runs.length - 1].options = { ...runs[runs.length - 1].options, breakLine: true };
  });
  return runs;
}

/** Ends a paragraph: the last run of a block breaks the line. */
const para = (runs: Runs): Runs => {
  if (runs.length) runs[runs.length - 1].options = { ...runs[runs.length - 1].options, breakLine: true };
  return runs;
};

function box(s: PptxGenJS.Slide, pal: Pal, x: number, y: number, w: number, h: number, accentLine = false) {
  s.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.12,
    fill: { color: INK, transparency: 93 },
    line: { color: accentLine ? pal.accent : DIM, transparency: accentLine ? 0 : 65, width: 1 },
  });
}

function head(s: PptxGenJS.Slide, pal: Pal, eyebrow: string, title: string) {
  s.addText(eyebrow.toUpperCase(), {
    x: X,
    y: 0.62,
    w: IW,
    h: 0.35,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: pal.accent,
    charSpacing: 3,
  });
  s.addText(rich(title, { fontFace: FONT, fontSize: 36, bold: true, color: INK }, pal.accent), {
    x: X,
    y: 0.98,
    w: IW,
    h: 1.2,
    valign: "top",
    margin: 0,
  });
}

function takeaway(s: PptxGenJS.Slide, pal: Pal, text: string | undefined, label: string) {
  if (!text) return;
  s.addShape("rect", { x: X, y: 5.75, w: 0.06, h: 0.7, fill: { color: pal.accent }, line: { color: pal.accent } });
  s.addText(
    [
      { text: `${label.toUpperCase()}   `, options: { fontFace: FONT, fontSize: 11, bold: true, color: pal.accent, charSpacing: 2 } },
      ...rich(text, { fontFace: FONT, fontSize: 16, bold: true, color: INK }, pal.accent),
    ],
    { x: X + 0.2, y: 5.75, w: IW - 0.2, h: 0.7, valign: "middle", fill: { color: INK, transparency: 93 } },
  );
}

/** Boxes side by side over the body, shortened when a takeaway sits under them. */
function columns(n: number, hasTakeaway: boolean, gap = 0.22) {
  const w = (IW - gap * (n - 1)) / n;
  const h = (hasTakeaway ? 5.55 : BODY_B) - BODY_Y;
  return Array.from({ length: n }, (_, i) => ({ x: X + i * (w + gap), y: BODY_Y, w, h }));
}

function draw(s: PptxGenJS.Slide, slide: Slide, pal: Pal, english: boolean) {
  const text = (size: number, color = SOFT, bold = false): PptxGenJS.TextPropsOptions => ({ fontFace: FONT, fontSize: size, color, bold });
  switch (slide.kind) {
    case "cover":
    case "end": {
      s.addShape("ellipse", {
        x: 8.6,
        y: 0.6,
        w: 6.3,
        h: 6.3,
        fill: { color: pal.accent, transparency: 92 },
        line: { color: DIM, transparency: 60 },
      });
      const runs: Runs = [
        ...para([{ text: "GEREGE NEXUS", options: { ...text(12, DIM, true), charSpacing: 5 } }]),
        ...(slide.kind === "cover" && slide.tags ? para([{ text: slide.tags.join("   ·   "), options: text(12, SOFT, true) }]) : []),
        ...(slide.kind === "cover"
          ? para([{ text: slide.eyebrow.toUpperCase(), options: { ...text(13, pal.accent, true), charSpacing: 3 } }])
          : []),
        ...para(rich(slide.title, text(slide.kind === "cover" ? 58 : 48, INK, true), pal.accent)),
        ...para(rich(slide.sub, text(22), pal.accent)),
      ];
      if (slide.kind === "cover" && slide.meta) runs.push({ text: slide.meta, options: { ...text(12, DIM, true), charSpacing: 3 } });
      s.addText(runs, { x: X, y: 0.9, w: 9.5, h: 5.7, valign: "middle", paraSpaceAfter: 10 });
      if (slide.kind === "end" && slide.links)
        s.addText(
          slide.links.map((l, i) => ({
            text: `${l.label} →${i < slide.links!.length - 1 ? "     " : ""}`,
            options: { ...text(14, INK, true), hyperlink: { url: l.href.startsWith("/") ? `${location.origin}${l.href}` : l.href } },
          })),
          { x: X, y: 6.1, w: IW, h: 0.6 },
        );
      return;
    }
    case "statement":
      s.addText(
        [
          ...para([{ text: slide.eyebrow.toUpperCase(), options: { ...text(13, pal.accent, true), charSpacing: 3 } }]),
          ...para(rich(slide.title, text(52, INK, true), pal.accent)),
          ...(slide.pill ? [{ text: slide.pill, options: text(16, pal.accent, true) }] : []),
        ],
        { x: X, y: 0.9, w: IW, h: 5.7, valign: "middle", paraSpaceAfter: 14 },
      );
      return;
    case "cards":
    case "steps":
    case "stats": {
      head(s, pal, slide.eyebrow, slide.title);
      const items =
        slide.kind === "cards"
          ? slide.cards.map((c) => ({ top: c.tag, title: c.title, body: c.text }))
          : slide.kind === "steps"
            ? slide.steps.map((c, i) => ({ top: String(i + 1).padStart(2, "0"), title: c.title, body: c.text }))
            : slide.stats.map((c) => ({ top: undefined, title: c.value, body: c.label }));
      columns(items.length, !!slide.takeaway).forEach((g, i) => {
        const it = items[i];
        box(s, pal, g.x, g.y, g.w, g.h);
        const big = slide.kind === "stats";
        s.addText(
          [
            ...(it.top ? para([{ text: it.top, options: text(slide.kind === "steps" ? 28 : 11, pal.accent, true) }]) : []),
            ...para(rich(it.title, text(big ? 54 : items.length > 3 ? 17 : 20, big ? pal.accent : INK, true), pal.accent)),
            ...rich(it.body, text(items.length > 3 ? 12 : 14), pal.accent),
          ],
          { x: g.x + 0.12, y: g.y + 0.12, w: g.w - 0.24, h: g.h - 0.24, valign: big ? "middle" : "top", paraSpaceAfter: 8 },
        );
      });
      takeaway(s, pal, slide.takeaway, english ? "Takeaway" : "Дүгнэлт");
      return;
    }
    case "table": {
      head(s, pal, slide.eyebrow, slide.title);
      const cell = (t: string, i: number, h = false): PptxGenJS.TableCell => ({
        text: h ? t.toUpperCase() : rich(t, text(13, i === 0 ? INK : SOFT, i === 0), pal.accent),
        options: h ? { ...text(10, pal.accent, true), fill: { color: pal.hi } } : {},
      });
      s.addTable([slide.head.map((t, i) => cell(t, i, true)), ...slide.rows.map((r) => r.map((t, i) => cell(t, i)))], {
        x: X,
        y: BODY_Y,
        w: IW,
        fontFace: FONT,
        border: { type: "solid", pt: 0.5, color: DIM },
        margin: 0.1,
        valign: "top",
      });
      return;
    }
    case "flow": {
      head(s, pal, slide.eyebrow, slide.title);
      const n = slide.nodes.length;
      const gap = 0.45;
      const w = (IW - gap * (n - 1)) / n;
      const h = slide.caption ? 3.4 : 3.9;
      slide.nodes.forEach((node, i) => {
        const x = X + i * (w + gap);
        box(s, pal, x, BODY_Y, w, h);
        s.addText(
          [
            ...para(rich(node.title, text(n > 4 ? 15 : 17, INK, true), pal.accent)),
            ...(node.text ? rich(node.text, text(n > 4 ? 11 : 12), pal.accent) : []),
          ],
          { x: x + 0.08, y: BODY_Y, w: w - 0.16, h, valign: "middle", paraSpaceAfter: 6 },
        );
        if (i) s.addText("→", { x: x - gap, y: BODY_Y, w: gap, h, align: "center", valign: "middle", ...text(22, pal.accent, true) });
      });
      if (slide.caption) s.addText(rich(slide.caption, text(14, DIM), pal.accent), { x: X, y: BODY_Y + h + 0.15, w: IW, h: 0.5 });
      return;
    }
    case "layers": {
      head(s, pal, slide.eyebrow, slide.title);
      const n = slide.layers.length;
      const gap = 0.12;
      const h = (BODY_B - BODY_Y - gap * (n - 1)) / n;
      slide.layers.forEach((l, i) => {
        const y = BODY_Y + i * (h + gap);
        box(s, pal, X, y, IW, h, i === 0);
        s.addText(l.name, { x: X + 0.2, y, w: 2.6, h, valign: "middle", ...text(16, INK, true) });
        s.addText(l.items.join("   ·   "), { x: X + 2.9, y, w: IW - 3.1, h, valign: "middle", ...text(13) });
      });
      return;
    }
    case "shots": {
      head(s, pal, slide.eyebrow, slide.title);
      // Widths share the row in proportion to each picture's width at the row's height.
      const h = BODY_B - BODY_Y - 0.45;
      const gap = 0.5;
      const natural = slide.shots.map((shot) => (h * shot.width) / shot.height);
      const k = Math.min(1, (IW - gap * (slide.shots.length - 1)) / natural.reduce((a, b) => a + b, 0));
      let x = X + (IW - natural.reduce((a, b) => a + b * k, 0) - gap * (slide.shots.length - 1)) / 2;
      slide.shots.forEach((shot, i) => {
        const w = natural[i] * k;
        const ih = h * k;
        s.addImage({ path: new URL(shot.src, location.origin).href, x, y: BODY_Y, w, h: ih, altText: shot.alt, rounding: false });
        s.addText(rich(shot.caption, text(14, SOFT, true), pal.accent), { x, y: BODY_Y + ih + 0.05, w, h: 0.4, align: "center" });
        x += w + gap;
      });
      return;
    }
    case "split": {
      head(s, pal, slide.eyebrow, slide.title);
      s.addText(
        slide.points.flatMap((p) => para([{ text: "▸  ", options: text(16, pal.accent, true) }, ...rich(p, text(16), pal.accent)])),
        { x: X, y: BODY_Y, w: IW * 0.44, h: BODY_B - BODY_Y, valign: "top", paraSpaceAfter: 12 },
      );
      const cx = X + IW * 0.47;
      const cw = IW * 0.53;
      s.addShape("roundRect", {
        x: cx,
        y: BODY_Y,
        w: cw,
        h: BODY_B - BODY_Y,
        rectRadius: 0.12,
        fill: { color: "030818", transparency: 20 },
        line: { color: DIM, transparency: 65 },
      });
      if (slide.codeLabel)
        s.addText(slide.codeLabel, {
          x: cx + 0.15,
          y: BODY_Y + 0.05,
          w: cw - 0.3,
          h: 0.35,
          fontFace: MONO,
          fontSize: 10,
          color: DIM,
          bold: true,
        });
      s.addText(slide.code, {
        x: cx + 0.15,
        y: BODY_Y + 0.45,
        w: cw - 0.3,
        h: BODY_B - BODY_Y - 0.55,
        valign: "top",
        fontFace: MONO,
        fontSize: 11,
        color: SOFT,
        fit: "shrink",
      });
      return;
    }
  }
}

/** Builds the deck and hands it to the browser as `<slug>.pptx`. */
export async function downloadPptx(deck: Deck, root: HTMLElement, english = false) {
  const { default: Pptx } = await import("pptxgenjs");
  const pal: Pal = { lo: hex(root, "--sl-lo", "0B2550"), hi: hex(root, "--sl-hi", "1F4FD6"), accent: hex(root, "--sl-accent", "5CE1E6") };
  const pptx = new Pptx();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = deck.title;
  pptx.company = "Gerege Systems";
  deck.slides.forEach((slide, i) => {
    const s = pptx.addSlide();
    s.background = { color: pal.lo };
    s.addShape("ellipse", {
      x: -3,
      y: -3.5,
      w: 10,
      h: 8,
      fill: { color: pal.hi, transparency: 78 },
      line: { color: pal.hi, transparency: 100 },
    });
    draw(s, slide, pal, english);
    if (slide.kind !== "cover")
      s.addText([{ text: deck.title.toUpperCase(), options: { fontFace: FONT, fontSize: 10, bold: true, color: DIM, charSpacing: 2 } }], {
        x: X,
        y: 6.85,
        w: IW / 2,
        h: 0.35,
      });
    if (slide.kind !== "cover")
      s.addText(`${i + 1} / ${deck.slides.length}`, {
        x: X + IW / 2,
        y: 6.85,
        w: IW / 2,
        h: 0.35,
        align: "right",
        fontFace: FONT,
        fontSize: 10,
        bold: true,
        color: DIM,
      });
  });
  await pptx.writeFile({ fileName: `${deck.slug}${english ? "-en" : ""}.pptx` });
}
