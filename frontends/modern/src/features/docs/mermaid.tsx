"use client";

import { useEffect } from "react";

/**
 * Draws the page's ```mermaid blocks (src/features/docs/docs renders them as <pre class="mermaid">).
 * Mermaid is loaded only on a page that has one, coloured from the console's
 * tokens, and drawn again when the theme flips between light and dark.
 */
export default function Mermaid() {
  useEffect(() => {
    let cancelled = false;
    const sources = new Map<Element, string>();
    const draw = async () => {
      const { default: mermaid } = await import("mermaid");
      if (cancelled) return;
      const css = getComputedStyle(document.documentElement);
      // Mermaid's colour maths reads hex/rgb, not the oklch some tokens are written in,
      // so each token is painted once and read back as rgb.
      const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const token = (name: string) => {
        const value = css.getPropertyValue(name).trim();
        if (!value) return "";
        paint.clearRect(0, 0, 1, 1);
        paint.fillStyle = value;
        paint.fillRect(0, 0, 1, 1);
        const [r, g, b] = paint.getImageData(0, 0, 1, 1).data;
        return `rgb(${r}, ${g}, ${b})`;
      };
      const nodes = [...document.querySelectorAll(".doc pre.mermaid")];
      for (const node of nodes) if (!sources.has(node)) sources.set(node, node.textContent ?? "");
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        class: { hideEmptyMembersBox: true },
        // Wider boxes before a label wraps: the default 200px stacked short boxes into tall columns.
        flowchart: { wrappingWidth: 320 },
        block: { padding: 6 },
        theme: "base",
        // The family the page is drawn in, resolved: given the CSS variable, Mermaid
        // measured labels in a fallback font and the wider real one overflowed the boxes.
        fontFamily: getComputedStyle(document.body).fontFamily || "system-ui, sans-serif",
        themeVariables: {
          darkMode: document.documentElement.classList.contains("dark"),
          background: token("--color-card"),
          primaryColor: token("--color-accent-soft") || token("--color-background-muted"),
          primaryBorderColor: token("--color-accent"),
          primaryTextColor: token("--color-foreground"),
          secondaryColor: token("--color-background-muted"),
          tertiaryColor: token("--color-background-subtle"),
          lineColor: token("--color-foreground-subtle"),
          textColor: token("--color-foreground"),
          clusterBkg: token("--color-background-subtle"),
          clusterBorder: token("--color-line"),
          edgeLabelBackground: token("--color-card"),
          // Sequence diagrams: soft actor boxes, light lifelines, the steps numbered in the accent.
          actorBkg: token("--color-accent-soft") || token("--color-background-muted"),
          actorBorder: token("--color-accent"),
          actorTextColor: token("--color-foreground"),
          actorLineColor: token("--color-foreground-subtle"),
          signalColor: token("--color-foreground-subtle"),
          signalTextColor: token("--color-foreground"),
          sequenceNumberColor: "#ffffff",
          labelBoxBkgColor: token("--color-card"),
          labelBoxBorderColor: token("--color-line"),
          labelTextColor: token("--color-foreground-muted"),
          loopTextColor: token("--color-foreground-muted"),
          activationBkgColor: token("--color-accent-soft"),
          activationBorderColor: token("--color-accent"),
          noteBkgColor: token("--color-card"),
          noteBorderColor: token("--color-line"),
          noteTextColor: token("--color-foreground-muted"),
          fontSize: "14px",
        },
      });
      // One render per block rather than mermaid.run: run hands the page's nodes to the
      // block diagram, which copies its config as JSON and fails on them.
      for (const [index, node] of nodes.entries()) {
        // Some diagrams (block, class) JSON-log a selection that reaches <html>, and React's fiber
        // on <html> makes that circular; while it renders, DOM nodes are left out of JSON.
        // ponytail: global patch for the length of one render; drop it once mermaid stops logging nodes.
        const stringify = JSON.stringify;
        {
          JSON.stringify = ((value: unknown, replacer?: unknown, space?: string | number) =>
            stringify(
              value,
              (key, item) => (item instanceof Node ? undefined : typeof replacer === "function" ? replacer(key, item) : item),
              space,
            )) as typeof JSON.stringify;
        }
        try {
          const { svg } = await mermaid.render(`mermaid-${index}-${Date.now()}`, sources.get(node)!);
          if (cancelled) return;
          node.innerHTML = svg;
          node.setAttribute("data-processed", "true");
        } catch {
          node.textContent = sources.get(node)!;
        } finally {
          JSON.stringify = stringify;
        }
      }
    };
    draw();
    const watch = new MutationObserver(() => draw());
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      cancelled = true;
      watch.disconnect();
    };
  }, []);
  return null;
}
